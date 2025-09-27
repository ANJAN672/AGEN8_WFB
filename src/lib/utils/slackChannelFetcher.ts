import { setSlackChannels } from '../realtime/SlackChannelManager';

// Cache for already fetched tokens to avoid duplicate requests
const fetchingTokens = new Set<string>();
const slackChannelCache = new Map<string, Array<{ id: string; label: string }>>();

/**
 * Utility to auto-fetch Slack channels when token changes in UI
 * This runs independently of the workflow execution context
 */
export async function autoFetchChannelsForUI(tokenVariable: string): Promise<boolean> {
  if (!tokenVariable || tokenVariable.trim() === '') {
    return false;
  }

  // Resolve token from variables
  const resolvedToken = await resolveTokenFromVariable(tokenVariable);
  if (!resolvedToken) {
    console.log(`⚠️ Could not resolve token variable: ${tokenVariable}`);
    return false;
  }

  // Check if already fetching or cached
  if (fetchingTokens.has(resolvedToken) || slackChannelCache.has(resolvedToken)) {
    return slackChannelCache.has(resolvedToken);
  }

  fetchingTokens.add(resolvedToken);
  
  try {
    console.log(`🔄 Auto-fetching channels for token variable: ${tokenVariable}`);
    
    const baseUrl = '/api/slack';
    const headers = {
      'Authorization': `Bearer ${resolvedToken}`,
      'Content-Type': 'application/json; charset=utf-8',
      'User-Agent': 'AGEN8-Slack-Integration/1.0'
    };

    const params = new URLSearchParams({
      exclude_archived: 'true',
      types: 'public_channel,private_channel',
      limit: '100'
    });

    const response = await fetch(`${baseUrl}/conversations.list?${params}`, {
      method: 'GET',
      headers
    });

    if (response.ok) {
      const result = await response.json();
      if (result.ok && result.channels) {
        // Format channels for dropdown
        const formattedChannels = result.channels.map((channel: { id: string; name: string; is_private?: boolean }) => ({
          id: channel.id,
          label: channel.is_private 
            ? `🔒 ${channel.name} (Private)` 
            : `📢 #${channel.name}`
        }));

        // Cache and update reactive system
        slackChannelCache.set(resolvedToken, formattedChannels);
        setSlackChannels(resolvedToken, formattedChannels);
        
        console.log(`✅ Auto-fetched ${formattedChannels.length} channels for dropdown`);
        console.log(`📋 Available channels: ${formattedChannels.slice(0, 5).map(c => c.label).join(', ')}${formattedChannels.length > 5 ? '...' : ''}`);
        
        return true;
      }
    }
  } catch (error) {
    console.error(`❌ Auto-fetch channels failed:`, error);
  } finally {
    fetchingTokens.delete(resolvedToken);
  }

  return false;
}

/**
 * Resolve token variable from Settings or Workflow Variables
 */
async function resolveTokenFromVariable(tokenVariable: string): Promise<string | null> {
  try {
    const getStore = (window as unknown as { __AGEN8_STORE__?: () => { apiKeys?: Record<string, string>, currentWorkflowId?: string, workspaces?: Array<{ id: string, workflows: Array<{ id: string, variables?: Record<string, string> }> }> } }).__AGEN8_STORE__;
    const state = typeof getStore === 'function' ? getStore() : undefined;
    
    if (!state) return null;

    const settingsKeys = state.apiKeys as Record<string, string> | undefined;
    const resolveFromSettings = (name: string) => settingsKeys ? settingsKeys[name] : undefined;
    
    const resolveFromVariables = (name: string) => {
      if (!state.currentWorkflowId || !Array.isArray(state.workspaces)) return undefined;
      const ws = state.workspaces.find(w => w.workflows?.some(wf => wf.id === state.currentWorkflowId));
      const wf = ws?.workflows?.find(wf => wf.id === state.currentWorkflowId);
      const vars = (wf?.variables || {}) as Record<string, string>;
      return vars[name];
    };

    const resolvedToken = resolveFromSettings(tokenVariable) || resolveFromVariables(tokenVariable);
    return resolvedToken || null;
  } catch (error) {
    console.error('Error resolving token variable:', error);
    return null;
  }
}

/**
 * Check if channels are already cached for a token variable
 */
export function hasChannelsForVariable(tokenVariable: string): boolean {
  return Array.from(slackChannelCache.keys()).some(token => 
    slackChannelCache.has(token) && slackChannelCache.get(token)!.length > 0
  );
}

/**
 * Clear cached channels (useful when token changes)
 */
export function clearChannelCache(): void {
  slackChannelCache.clear();
  fetchingTokens.clear();
}
