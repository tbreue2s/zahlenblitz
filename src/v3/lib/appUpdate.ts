import { Capacitor } from '@capacitor/core';
import {
  AppUpdate,
  AppUpdateAvailability,
  FlexibleUpdateInstallStatus,
} from '@capawesome/capacitor-app-update';

let hasCheckedForUpdate = false;

/**
 * Prüft auf Android (inkl. Google Play Geschlossener Test) einmalig pro App-Start,
 * ob eine neuere Version im Play Store verfügbar ist, und stößt das offizielle
 * In-App-Update-Popup an. Auf Web/PWA sowie offline passiert nichts.
 */
export async function checkAndPromptAndroidUpdate(): Promise<void> {
  if (hasCheckedForUpdate) return;
  hasCheckedForUpdate = true;

  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return;
  }

  try {
    const info = await AppUpdate.getAppUpdateInfo();

    if (info.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) {
      await AppUpdate.completeFlexibleUpdate();
      return;
    }

    if (info.updateAvailability !== AppUpdateAvailability.UPDATE_AVAILABLE) {
      return;
    }

    if (info.flexibleUpdateAllowed) {
      await AppUpdate.addListener('onFlexibleUpdateStateChange', async (state) => {
        if (state.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) {
          try {
            await AppUpdate.completeFlexibleUpdate();
          } catch {
            // Installation kann beim nächsten App-Start abgeschlossen werden
          }
        }
      });
      await AppUpdate.startFlexibleUpdate();
    } else if (info.immediateUpdateAllowed) {
      await AppUpdate.performImmediateUpdate();
    }
  } catch {
    // Offline, Sideload oder kein Play Store – still ignorieren
  }
}
