/**
 * R48 The pull requests and deployments linked to one work item, from the Teamwork Graph, read as the person looking
 * (the graph filters by what they may see). Missing data or a missing scope is an empty answer, never an error: the
 * panel then simply leaves the row out. Same query shape the other Forge apps on the graph use.
 */
import api from '@forge/api';

const QUERY = `query flashback_linkedCode($id: ID!) {
  deployments: jiraWorkItemLinkedExternalDeployments(id: $id, first: 25) {
    edges { node { __typename ... on ExternalDeployment {
      displayName state createdAt lastUpdatedAt url
      environment { displayName type }
    } } }
  }
  pullRequests: jiraWorkItemLinkedExternalPullRequests(id: $id, first: 25) {
    edges { node { __typename ... on ExternalPullRequest { title displayId status url } } }
  }
}`;

const nodes = (c) => (c?.edges ?? []).map((e) => e?.node).filter(Boolean);
const str = (v) => (typeof v === 'string' ? v : undefined);
const safeUrl = (v) => (typeof v === 'string' && /^https:\/\//.test(v) ? v : null);

export function toLinkedCode(body) {
  const data = body?.data ?? {};
  return {
    available: !!body?.data || !body?.errors?.length,
    deployments: nodes(data.deployments).filter((n) => n.__typename === 'ExternalDeployment').map((n) => ({
      name: str(n.displayName) ?? 'Deployment',
      state: String(n.state ?? 'unknown').toLowerCase(),
      environment: str(n.environment?.displayName) ?? '',
      environmentType: String(n.environment?.type ?? 'unknown').toLowerCase(),
      at: str(n.lastUpdatedAt) ?? str(n.createdAt) ?? null,
      url: safeUrl(n.url),
    })),
    pullRequests: nodes(data.pullRequests).filter((n) => n.__typename === 'ExternalPullRequest').map((n) => ({
      title: str(n.title) ?? 'Pull request',
      id: str(n.displayId) ?? null,
      status: String(n.status ?? 'unknown').toLowerCase(),
      url: safeUrl(n.url),
    })),
  };
}

export async function linkedCode(cloudId, issueId) {
  if (!cloudId || !/^\d+$/.test(String(issueId ?? ''))) return { available: false, pullRequests: [], deployments: [] };
  try {
    const res = await api.asUser().requestTeamworkGraph(QUERY, { id: `ari:cloud:jira:${cloudId}:issue/${issueId}` }, 'flashback_linkedCode');
    if (!res.ok) return { available: false, pullRequests: [], deployments: [] };
    return toLinkedCode(await res.json());
  } catch {
    return { available: false, pullRequests: [], deployments: [] };
  }
}
