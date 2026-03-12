import axios, { AxiosInstance } from 'axios';
import { config } from '../config.js';
import { Logger } from '../utils/logger.js';

const logger = new Logger('JiraClient');

export interface JiraIssue {
  key: string;
  fields: {
    summary: string;
    description: string | null;
    status: { name: string };
    priority: { name: string; id: string };
    issuetype: { name: string };
    labels: string[];
    created: string;
    updated: string;
    creator: { displayName: string; emailAddress: string };
    assignee: { displayName: string; emailAddress: string } | null;
    comment?: { total: number };
    project: { key: string; name: string };
    [key: string]: any;
  };
}

export interface JiraComment {
  id: string;
  author: { displayName: string; emailAddress: string };
  body: any; // ADF format in v3, string in v2
  created: string;
  updated: string;
}

export interface JiraTransition {
  id: string;
  name: string;
  to: { name: string };
}

export interface JiraSearchResult {
  total: number;
  maxResults: number;
  startAt: number;
  issues: JiraIssue[];
}

export class JiraClient {
  private http: AxiosInstance;

  constructor() {
    this.http = axios.create({
      baseURL: `${config.jira.baseUrl}/rest/api/3`,
      headers: {
        'Authorization': config.jira.authHeader,
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      timeout: 30000
    });

    logger.info(`Jira client initialized: ${config.jira.baseUrl}`);
  }

  // ===== ISSUE SEARCH =====

  async searchIssues(jql: string, maxResults: number = 20, fields: string[] = ['summary', 'description', 'status', 'priority', 'labels', 'creator', 'assignee', 'created', 'updated', 'issuetype', 'comment', 'project']): Promise<JiraSearchResult> {
    logger.info(`Searching issues: ${jql}`);
    const response = await this.http.post('/search', {
      jql,
      maxResults,
      fields
    });
    logger.info(`Found ${response.data.total} issues`);
    return response.data;
  }

  async getOpenTickets(projectKey?: string, maxResults: number = 10): Promise<JiraIssue[]> {
    const project = projectKey || config.jira.projectKey;
    const jql = `project = '${project}' AND status = 'To Do' ORDER BY created DESC`;
    const result = await this.searchIssues(jql, maxResults);
    return result.issues;
  }

  async getSimilarResolvedTickets(labels: string[], excludeKey?: string, maxResults: number = 10): Promise<JiraIssue[]> {
    if (labels.length === 0) return [];

    const labelsFilter = labels.map(l => `"${l}"`).join(', ');
    let jql = `status in ("Resolved", "Closed", "Done") AND labels in (${labelsFilter})`;
    if (excludeKey) {
      jql += ` AND key != ${excludeKey}`;
    }
    jql += ' AND resolutiondate >= startOfMonth(-3) ORDER BY resolutiondate DESC';

    const result = await this.searchIssues(jql, maxResults, [
      'summary', 'description', 'status', 'labels', 'creator', 'created', 'comment', 'resolution'
    ]);
    return result.issues;
  }

  // ===== SINGLE ISSUE =====

  async getIssue(issueKey: string): Promise<JiraIssue> {
    logger.info(`Getting issue: ${issueKey}`);
    const response = await this.http.get(`/issue/${issueKey}`);
    return response.data;
  }

  async updateIssue(issueKey: string, update: {
    summary?: string;
    description?: string;
    labels?: string[];
    priority?: string;
    assignee?: string;
  }): Promise<void> {
    logger.info(`Updating issue: ${issueKey}`);

    const fields: any = {};
    if (update.summary) fields.summary = update.summary;
    if (update.description) {
      // Jira Cloud v3 uses ADF (Atlassian Document Format)
      fields.description = {
        type: 'doc',
        version: 1,
        content: [{
          type: 'paragraph',
          content: [{ type: 'text', text: update.description }]
        }]
      };
    }
    if (update.labels) fields.labels = update.labels;
    if (update.priority) fields.priority = { id: update.priority };
    if (update.assignee) fields.assignee = { accountId: update.assignee };

    await this.http.put(`/issue/${issueKey}`, { fields });
    logger.info(`Issue ${issueKey} updated`);
  }

  // ===== COMMENTS =====

  async getComments(issueKey: string, maxResults: number = 20): Promise<JiraComment[]> {
    logger.info(`Getting comments for: ${issueKey}`);
    const response = await this.http.get(`/issue/${issueKey}/comment`, {
      params: { maxResults, orderBy: '-created' }
    });
    return response.data.comments;
  }

  async addComment(issueKey: string, text: string): Promise<JiraComment> {
    logger.info(`Adding comment to: ${issueKey}`);
    // Jira Cloud v3 uses ADF
    const body = {
      type: 'doc',
      version: 1,
      content: [{
        type: 'paragraph',
        content: [{ type: 'text', text }]
      }]
    };
    const response = await this.http.post(`/issue/${issueKey}/comment`, { body });
    logger.info(`Comment added to ${issueKey}`);
    return response.data;
  }

  // ===== TRANSITIONS =====

  async getTransitions(issueKey: string): Promise<JiraTransition[]> {
    const response = await this.http.get(`/issue/${issueKey}/transitions`);
    return response.data.transitions;
  }

  async transitionIssue(issueKey: string, transitionName: string): Promise<void> {
    logger.info(`Transitioning ${issueKey} to: ${transitionName}`);
    const transitions = await this.getTransitions(issueKey);
    const transition = transitions.find(
      t => t.name.toLowerCase() === transitionName.toLowerCase() ||
           t.to.name.toLowerCase() === transitionName.toLowerCase()
    );
    if (!transition) {
      const available = transitions.map(t => t.name).join(', ');
      throw new Error(`Transition "${transitionName}" not found. Available: ${available}`);
    }
    await this.http.post(`/issue/${issueKey}/transitions`, {
      transition: { id: transition.id }
    });
    logger.info(`${issueKey} transitioned to ${transitionName}`);
  }

  // ===== PROJECTS =====

  async getProjects(): Promise<any[]> {
    const response = await this.http.get('/project');
    return response.data;
  }

  // ===== HELPERS =====

  /**
   * Extract plain text from Jira ADF (Atlassian Document Format) body
   */
  static extractTextFromAdf(adfBody: any): string {
    if (!adfBody) return '';
    if (typeof adfBody === 'string') return adfBody;
    if (!adfBody.content) return '';

    const extractContent = (nodes: any[]): string => {
      return nodes.map(node => {
        if (node.type === 'text') return node.text || '';
        if (node.content) return extractContent(node.content);
        if (node.type === 'hardBreak') return '\n';
        return '';
      }).join('');
    };

    return extractContent(adfBody.content);
  }

  /**
   * Simplify a Jira issue to essential fields
   */
  static simplifyIssue(issue: JiraIssue): Record<string, any> {
    return {
      key: issue.key,
      project: issue.fields.project?.key,
      type: issue.fields.issuetype?.name,
      summary: issue.fields.summary,
      description: JiraClient.extractTextFromAdf(issue.fields.description),
      status: issue.fields.status?.name,
      priority: issue.fields.priority?.name,
      labels: issue.fields.labels || [],
      creator: issue.fields.creator?.displayName,
      creatorEmail: issue.fields.creator?.emailAddress,
      assignee: issue.fields.assignee?.displayName || 'Unassigned',
      created: issue.fields.created,
      updated: issue.fields.updated,
      commentCount: issue.fields.comment?.total || 0
    };
  }
}
