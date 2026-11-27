import { auth } from './firebase';

export interface AiCategorizeResult {
  configured: boolean;
  suggestedCategory?: string;
  suggestedPriority?: string;
  suggestedDepartment?: string;
  sentiment?: string;
  summary?: string;
  error?: string;
}

export interface AiFeedbackSummaryResult {
  configured: boolean;
  executiveSummary?: string;
  topActionItems?: string[];
  error?: string;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export async function analyzeComplaintWithAi(
  description: string,
  locationType: string
): Promise<AiCategorizeResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/categorize', {
    method: 'POST',
    headers,
    body: JSON.stringify({ description, locationType }),
  });
  const data = (await res.json()) as AiCategorizeResult;
  if (!res.ok) {
    return {
      configured: Boolean(data.configured),
      error: data.error || 'AI categorization unavailable.',
    };
  }
  return data;
}

export async function summarizeFeedbackWithAi(
  items: Array<{
    category: string;
    department: string;
    location: string;
    status: string;
    rating: number | null;
    comment: string;
  }>
): Promise<AiFeedbackSummaryResult> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/ai/summarize-feedback', {
    method: 'POST',
    headers,
    body: JSON.stringify({ items }),
  });
  const data = (await res.json()) as AiFeedbackSummaryResult;
  if (!res.ok) {
    return {
      configured: Boolean(data.configured),
      error: data.error || 'AI summary unavailable.',
    };
  }
  return data;
}

export async function fetchKioskConfig(): Promise<{
  productionUrl: string;
  environmentUrl: string | null;
}> {
  const res = await fetch('/api/config/kiosk');
  if (!res.ok) {
    return {
      productionUrl:
        'https://ais-pre-7vejzabqcfcrjbedptmeik-1011262307089.asia-east1.run.app/?page=submit',
      environmentUrl: null,
    };
  }
  return (await res.json()) as { productionUrl: string; environmentUrl: string | null };
}
