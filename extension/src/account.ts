import type { AccountState } from './features/account/profile';

const profile = document.querySelector<HTMLAnchorElement>('#profile')!;
const action = document.querySelector<HTMLAnchorElement>('#action')!;
const balance = document.querySelector('#balance')!;
const dashboard = __PROPAAR_WEBSITE_URL__ + '/dashboard';
profile.href = action.href = dashboard;

function render(account: AccountState) {
  if (account === 'signed-out') {
    balance.textContent = 'Sign in for 5 free review credits per day.';
    action.textContent = 'Sign in to ProPaar';
    action.href = __PROPAAR_WEBSITE_URL__ + '/auth/login?redirect=/dashboard';
  } else if (typeof account === 'string') {
    balance.textContent = 'Could not load your balance. Try again shortly.';
  } else {
    const avatar = document.querySelector('#avatar')!;
    const fallback = () => { avatar.textContent = account.name.slice(0, 1).toUpperCase(); };
    if (account.avatarUrl) {
      const image = new Image();
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.onerror = fallback;
      image.src = account.avatarUrl;
      avatar.append(image);
    } else fallback();
    document.querySelector('#name')!.textContent = account.name;
    profile.hidden = false;
    balance.textContent = account.unlimited ? 'Unlimited review credits' : account.remaining + ' of ' + account.total + ' credits left today';
  }
}

void chrome.runtime.sendMessage<{ type: string }, AccountState>({ type: 'PROPAR_GET_PROFILE' })
  .then(render).catch(() => render('unavailable'));
