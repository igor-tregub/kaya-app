import { Button } from '../../components/Button';
import { MessageScreen } from '../shell/MessageScreen';

/** Shown over the whole app when the Cloudflare login has expired. Unsaved input is lost by the page visit. */
export function SignInScreen({ visit = (url: string) => window.location.assign(url) }: { visit?: (url: string) => void }) {
  return (
    <MessageScreen emoji="👨" title="Ask Dad to sign in">
      <Button icon="🔑" onClick={() => visit('/api/signin')}>
        Sign in
      </Button>
    </MessageScreen>
  );
}
