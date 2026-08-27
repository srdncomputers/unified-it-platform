import { json } from '@sveltejs/kit';
import { getToken, getUserId, getAllConnectors, saveConnector, updateConnectorStatus, getDB } from '$lib/memory.js';
import { testConnection } from '$lib/connectors/azure.js';
import { testAWSConnection } from '$lib/connectors/aws.js';
import { testGCPConnection } from '$lib/connectors/gcp.js';

export async function GET({ request }) {
  try {
    const token  = getToken(request);
    const userId = await getUserId(request);
    const connectors = await getAllConnectors(userId, token);
    return json(connectors);
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}

export async function POST({ request }) {
  try {
    const token  = getToken(request);
    const userId = await getUserId(request);
    const body   = await request.json();
    const { platform, credentials } = body;

    if (platform === 'azure') {
      const result = await testConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('azure', credentials.name||'Azure', credentials, 'connected', userId, token);
      return json({ success:true, subscriptions:result.subscriptions });
    }
    if (platform === 'aws') {
      const result = await testAWSConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('aws', credentials.name||`AWS (${credentials.region})`, credentials, 'connected', userId, token);
      return json({ success:true, accountId:result.accountId });
    }
    if (platform === 'gcp') {
      const result = await testGCPConnection(credentials);
      if (!result.success) return json({ success:false, error:result.error });
      await saveConnector('gcp', credentials.name||`GCP (${result.projectId})`, credentials, 'connected', userId, token);
      return json({ success:true, projectId:result.projectId });
    }
    await saveConnector(platform, body.name||platform, credentials, 'connected', userId, token);
    return json({ success: true });
  } catch(e) { return json({ success:false, error: e.message }, { status: 500 }); }
}

export async function DELETE({ request }) {
  try {
    const token  = getToken(request);
    const userId = await getUserId(request);
    const { platform } = await request.json();
    await updateConnectorStatus(platform, 'disconnected', userId, token);
    return json({ success: true });
  } catch(e) { return json({ error: e.message }, { status: 500 }); }
}
