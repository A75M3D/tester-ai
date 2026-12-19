import { subscribeToAuth } from './services/auth.service';
import { bootstrapUserData } from './services/bootstrap.service';

let started = false;

export function startAuthBootstrap() {
  if (started) return () => {};
  started = true;

  return subscribeToAuth((user) => {
    if (!user || !user.emailVerified) return;
    bootstrapUserData(user).catch((error) => {
      // Do not block the application shell. Surface this through the app's error UI later.
      console.error('Tester AI user bootstrap failed', error);
    });
  });
}
