import { BigQuery } from "@google-cloud/bigquery";
import * as fs from "fs";
import * as path from "path";

let client: BigQuery | null = null;

function getBigQueryClient(): BigQuery {
  if (client) return client;
  const keyPath = path.join(process.cwd(), "service_account.json");
  let creds: any;
  if (fs.existsSync(keyPath)) {
    creds = JSON.parse(fs.readFileSync(keyPath, "utf-8"));
  } else {
    const j = process.env.GOOGLE_APPLICATION_CREDENTIALS_JSON;
    if (!j) throw new Error("No credentials found");
    creds = JSON.parse(j);
  }
  client = new BigQuery({ projectId: creds.project_id, credentials: creds });
  return client;
}

const PROJECT = () => process.env.BQ_PROJECT_ID || "analyticstests-428009";
const DATASET = () => process.env.BQ_DATASET || "megapolis";
const T_MAIN = () => process.env.BQ_TABLE_COSTS || "b24_megapolis_leads_roistat_contacts_deals_ym_man_cost_yd_join";

function fqn(table: string) {
  return `\`${PROJECT()}.${DATASET()}.${table}\``;
}

export interface AnalyticsRow {
  date: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string | null;
  utm_term: string | null;
  channel: string;
  costs: number;
  leads: number;
  deals: number;
  revenue: number;
  deal_sum_oplaty: number;
}

export interface FilterOptions {
  utm_sources: string[];
  utm_mediums: string[];
  utm_campaigns: string[];
  channels: string[];
  deal_stages: string[];
  deal_categories: string[];
  lead_statuses: string[];
  assigned_users: string[];
  date_min: string;
  date_max: string;
}

export interface DashboardData {
  rows: AnalyticsRow[];
  filters: FilterOptions;
  totals: {
    costs: number;
    leads: number;
    deals: number;
    revenue: number;
    deal_sum_oplaty: number;
    roi: number;
  };
}

export async function fetchDashboardData(params: {
  date_from?: string;
  date_to?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  channel?: string;
  deal_stage?: string;
  deal_category?: string;
  lead_status?: string;
  assigned?: string;
}): Promise<DashboardData> {
  const bq = getBigQueryClient();

  const conditions: string[] = [];
  const queryParams: Record<string, string> = {};

  if (params.date_from) { conditions.push("unified_date >= @date_from"); queryParams.date_from = params.date_from; }
  if (params.date_to) { conditions.push("unified_date <= @date_to"); queryParams.date_to = params.date_to; }
  if (params.utm_source) { conditions.push("unified_utm_source = @utm_source"); queryParams.utm_source = params.utm_source; }
  if (params.utm_medium) { conditions.push("unified_utm_medium = @utm_medium"); queryParams.utm_medium = params.utm_medium; }
  if (params.utm_campaign) { conditions.push("unified_utm_campaign = @utm_campaign"); queryParams.utm_campaign = params.utm_campaign; }
  if (params.channel) { conditions.push("unified_channel = @channel"); queryParams.channel = params.channel; }
  if (params.deal_stage) { conditions.push("DEAL_STAGE_ID_RU = @deal_stage"); queryParams.deal_stage = params.deal_stage; }
  if (params.deal_category) { conditions.push("DEAL_CATEGORY_ID_RU = @deal_category"); queryParams.deal_category = params.deal_category; }
  if (params.lead_status) { conditions.push("LEAD_STATUS_ID_RU = @lead_status"); queryParams.lead_status = params.lead_status; }
  if (params.assigned) { conditions.push("DEAL_ASSIGNED_BY_ID_RU = @assigned"); queryParams.assigned = params.assigned; }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const mainQuery = `
    SELECT
      FORMAT_DATE('%Y-%m-%d', unified_date) AS date,
      IFNULL(unified_utm_source, '(not set)') AS utm_source,
      IFNULL(unified_utm_medium, '(not set)') AS utm_medium,
      IFNULL(unified_utm_campaign, '(not set)') AS utm_campaign,
      IFNULL(unified_utm_content, '(not set)') AS utm_content,
      IFNULL(unified_utm_term, '(not set)') AS utm_term,
      IFNULL(unified_channel, '(not set)') AS channel,
      SUM(IFNULL(union_Cost, 0)) AS costs,
      COUNT(DISTINCT LEAD_ID) AS leads,
      COUNT(DISTINCT DEAL_ID) AS deals,
      SUM(IFNULL(DEAL_OPPORTUNITY, 0)) AS revenue,
      SUM(IFNULL(DEAL_summa_oplaty_1c, 0)) AS deal_sum_oplaty
    FROM ${fqn(T_MAIN())}
    ${where}
    GROUP BY 1, 2, 3, 4, 5, 6, 7
    ORDER BY date DESC
    LIMIT 5000
  `;

  const filtersQuery = `
    SELECT
      ARRAY_AGG(DISTINCT unified_utm_source IGNORE NULLS ORDER BY unified_utm_source) AS utm_sources,
      ARRAY_AGG(DISTINCT unified_utm_medium IGNORE NULLS ORDER BY unified_utm_medium) AS utm_mediums,
      ARRAY_AGG(DISTINCT unified_utm_campaign IGNORE NULLS ORDER BY unified_utm_campaign) AS utm_campaigns,
      ARRAY_AGG(DISTINCT unified_channel IGNORE NULLS ORDER BY unified_channel) AS channels,
      ARRAY_AGG(DISTINCT DEAL_STAGE_ID_RU IGNORE NULLS ORDER BY DEAL_STAGE_ID_RU) AS deal_stages,
      ARRAY_AGG(DISTINCT DEAL_CATEGORY_ID_RU IGNORE NULLS ORDER BY DEAL_CATEGORY_ID_RU) AS deal_categories,
      ARRAY_AGG(DISTINCT LEAD_STATUS_ID_RU IGNORE NULLS ORDER BY LEAD_STATUS_ID_RU) AS lead_statuses,
      ARRAY_AGG(DISTINCT DEAL_ASSIGNED_BY_ID_RU IGNORE NULLS ORDER BY DEAL_ASSIGNED_BY_ID_RU) AS assigned_users,
      FORMAT_DATE('%Y-%m-%d', MIN(unified_date)) AS date_min,
      FORMAT_DATE('%Y-%m-%d', MAX(unified_date)) AS date_max
    FROM ${fqn(T_MAIN())}
  `;

  const [mainResult, filtersResult] = await Promise.all([
    bq.query({ query: mainQuery, params: queryParams }),
    bq.query({ query: filtersQuery }),
  ]);

  const rows: AnalyticsRow[] = mainResult[0].map((r: any) => ({
    date: r.date,
    utm_source: r.utm_source,
    utm_medium: r.utm_medium,
    utm_campaign: r.utm_campaign,
    utm_content: r.utm_content,
    utm_term: r.utm_term,
    channel: r.channel,
    costs: Number(r.costs) || 0,
    leads: Number(r.leads) || 0,
    deals: Number(r.deals) || 0,
    revenue: Number(r.revenue) || 0,
    deal_sum_oplaty: Number(r.deal_sum_oplaty) || 0,
  }));

  const f = filtersResult[0][0] || {};
  const filters: FilterOptions = {
    utm_sources: f.utm_sources || [],
    utm_mediums: f.utm_mediums || [],
    utm_campaigns: f.utm_campaigns || [],
    channels: f.channels || [],
    deal_stages: f.deal_stages || [],
    deal_categories: f.deal_categories || [],
    lead_statuses: f.lead_statuses || [],
    assigned_users: f.assigned_users || [],
    date_min: f.date_min || "",
    date_max: f.date_max || "",
  };

  const totals = rows.reduce(
    (acc, r) => ({
      costs: acc.costs + r.costs,
      leads: acc.leads + r.leads,
      deals: acc.deals + r.deals,
      revenue: acc.revenue + r.revenue,
      deal_sum_oplaty: acc.deal_sum_oplaty + r.deal_sum_oplaty,
      roi: 0,
    }),
    { costs: 0, leads: 0, deals: 0, revenue: 0, deal_sum_oplaty: 0, roi: 0 }
  );

  totals.roi = totals.costs > 0 ? ((totals.revenue - totals.costs) / totals.costs) * 100 : 0;

  return { rows, filters, totals };
}
