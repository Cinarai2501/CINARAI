'use client';

import { useEffect } from 'react';
import { App } from '@capacitor/app';
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';

export function AndroidBackButtonHandler() {
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') {
      return;
    }

    let disposed = false;
    let listener: PluginListenerHandle | undefined;

    const handleBackButton = ({ canGoBack }: { canGoBack: boolean }) => {
      if (canGoBack) {
        window.history.back();
        return;
      }

      void App.exitApp().catch((error: unknown) => {
        console.error('Failed to exit the app after Android Back:', error);
      });
    };

    const registerListener = async () => {
      const registeredListener = await App.addListener('backButton', handleBackButton);

      if (disposed) {
        await registeredListener.remove();
        return;
      }

      listener = registeredListener;
    };

    void registerListener().catch((error: unknown) => {
      console.error('Failed to register the Android Back listener:', error);
    });

    return () => {
      disposed = true;
      if (listener) {
        void listener.remove().catch((error: unknown) => {
          console.error('Failed to remove the Android Back listener:', error);
        });
      }
    };
  }, []);

  return null;
}
