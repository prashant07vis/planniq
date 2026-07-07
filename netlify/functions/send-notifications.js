const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const webpush = require('web-push');

function getAdminApp() {
  if (getApps().length === 0) {
    return initializeApp({
      credential: cert({
        projectId: process.env.FCM_PROJECT_ID,
        clientEmail: process.env.FCM_CLIENT_EMAIL,
        privateKey: process.env.FCM_PRIVATE_KEY?.replace(/\\n/g, '\n'),
      })
    });
  }
  return getApps()[0];
}

exports.handler = async () => {
  try {
    webpush.setVapidDetails(
      'mailto:taskflow@app.com',
      process.env.VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );

    const app = getAdminApp();
    const db = getFirestore(app);
    const today = new Date(); today.setHours(0,0,0,0);

    const subsSnapshot = await db.collection('subscriptions').get();

    for (const subDoc of subsSnapshot.docs) {
      const { subscription, deviceId } = subDoc.data();

      const tasksSnapshot = await db.collection('tasks')
        .where('userId', '==', deviceId)
        .where('done', '==', false)
        .get();

      const tasks = tasksSnapshot.docs.map(d => d.data());
      const overdue = [], todayTasks = [], tomorrowTasks = [];

      tasks.forEach(t => {
        if (t.dueDate === 'Today') todayTasks.push(t);
        else if (t.dueDate === 'Tomorrow') tomorrowTasks.push(t);
        else {
          try {
            const taskDate = new Date(t.dueDate + ', ' + today.getFullYear());
            if (!isNaN(taskDate) && taskDate < today) overdue.push(t);
          } catch (e) {}
        }
      });

      const notifications = [];

      if (overdue.length > 0) notifications.push({
        title: '⚠️ Overdue Tasks!',
        body: `${overdue.length} overdue: ${overdue[0].title}${overdue.length > 1 ? ` +${overdue.length-1} more` : ''}`,
        tag: 'overdue'
      });

      if (todayTasks.length > 0) notifications.push({
        title: '📋 Tasks Due Today',
        body: `${todayTasks.length} today: ${todayTasks[0].title}${todayTasks.length > 1 ? ` +${todayTasks.length-1} more` : ''}`,
        tag: 'today'
      });

      if (tomorrowTasks.length > 0) notifications.push({
        title: '📅 Due Tomorrow',
        body: `${tomorrowTasks.length} tomorrow: ${tomorrowTasks[0].title}${tomorrowTasks.length > 1 ? ` +${tomorrowTasks.length-1} more` : ''}`,
        tag: 'tomorrow'
      });

      for (const notif of notifications) {
        try {
          await webpush.sendNotification(subscription, JSON.stringify(notif));
        } catch (err) {
          if (err.statusCode === 410) await subDoc.ref.delete();
        }
      }
    }

    return { statusCode: 200, body: JSON.stringify({ success: true }) };
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};