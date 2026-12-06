import { isPermissionGranted, requestPermission, sendNotification } from "@tauri-apps/plugin-notification";
import { careRepo } from "./repos/care";
import { contactLogRepo } from "./repos/contactLog";
import { localIsoDate } from './money';

export async function notifyDueTasks(): Promise<void> {
  try {
    if (!(await isPermissionGranted())) {
      await requestPermission();
    }
    if (!(await isPermissionGranted())) {
      return;
    }

    const today = localIsoDate();
    const tasks = await careRepo.listDue(today);

    for (const task of tasks) {
      sendNotification({ title: 'Care due', body: task.task });
    }

    for (const r of await contactLogRepo.due(today)) {
      sendNotification({ title: 'Follow-up due', body: `${r.name}: ${r.text}` });
    }
  } catch (error) {
    console.error('Error notifying due tasks:', error);
  }
}
