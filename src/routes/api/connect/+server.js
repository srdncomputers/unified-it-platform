import { json } from '@sveltejs/kit';
import { getConnector, getAllConnectors, saveConnector, updateConnectorStatus, getDB } from '$lib/memory.js';
import { testConnection } from '$lib/connectors/azure.js';
import { testAWSConnection } from '$lib/connectors/aws.js';
import { testGCPConnection } from '$lib/connectors/gcp.js';

// Extract user ID from Authorization header
async function getUserId(request) {
  const auth = request.headers.get('authorization') || '';
  const token = auth.replace('Bearer ', '').trim();
  if (!token) return null;
  const sb = getDB();
  const { data: { user } } = await sb.auth.getUser(token);
  return user?.id || null;
}

export async function GET({ request }) {
  try {
    const userId = await getUserId(request);
    const connectors = await getAllConnectors(userId);
    return json(connectors);
  } catch(e) {
    return json({ error: e.message }, { status: 500 });
  }
}

export async function POST({ request }) {
  try {
    const userId = await getUserId(request);
    const body = await request.json();
    const { platform, credentials } = body;

    if (platform === 'azure') {
      const result = await testConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('azure', credentials.name||'Azure', credentials, 'connected', userId);
      return json({ success:true, subscriptions:result.subscriptions });
    }

    if (platform === 'aws') {
      const result = await testAWSConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('aws', credentials.name||`AWS (${credentials.region})`, credentials, 'connected', userId);
      return json({ success:true, accountId:result.accountId, region:result.region, arn:result.arn });
    }

    if (platform === 'gcp') {
      const result = await testGCPConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('gcp', credentials.name||`GCP (${result.projectId})`, credentials, 'connected', userId);
      return json({ success:true, projectId:result.projectId, projectName:result.projectName });
    }

    await saveConnector(platform, body.name||platform, credentials, 'connected', userId);
    return json({ success: true });

  } catch(e) {
    return json({ success:false, error: e.message }, { status: 500 });
  }
}

export async function DELETE({ request }) {
  try {
    const userId = await getUserId(request);
    const { platform } = await request.json();
    await updateConnectorStatus(platform, 'disconnected', userId);
    return json({ success: true });
  } catch(e) {
    return json({ error: e.message }, { status: 500 });
  }
}
