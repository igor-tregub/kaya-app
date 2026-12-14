import { MessageScreen, messageStyles } from '../shell/MessageScreen';

/** Shown over the whole app when the Cloudflare login has expired. Unsaved input is lost by the page visit. */
export function SignInScreen({ visit = (url: string) => window.location.assign(url) }: { visit?: (url: string) => void }) {
  return (
    <MessageScreen emoji="👨" title="Ask Dad to sign in">
      <button type="button" className={messageStyles.button} onClick={() => visit('/api/signin')}>
        <span aria-hidden="true">🔑</span> Sign in
      </button>
    </MessageScreen>
  );
}
