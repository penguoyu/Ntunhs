// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { CLIENT_ID, REDIRECT_URI, authorize, exchangeToken, pkceChallenge, randomString, verifyJwt } from '../mockOAuth';
import { INITIAL_USERS } from '../../data/users';

const user = INITIAL_USERS[0];

const login = async (verifier = randomString(32)) => {
  const code = authorize({ user, clientId: CLIENT_ID, redirectUri: REDIRECT_URI, codeChallenge: await pkceChallenge(verifier), scope: 'openid' });
  return { code, verifier };
};

describe('模擬 OAuth 2.0 + PKCE + JWT', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('正確的 code_verifier 可換到有效的 JWT', async () => {
    const { code, verifier } = await login();
    const res = await exchangeToken({ code, codeVerifier: verifier, clientId: CLIENT_ID, redirectUri: REDIRECT_URI }, INITIAL_USERS);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const v = await verifyJwt(res.access_token);
    expect(v.ok && v.claims.sub).toBe(user.id);
  });

  it('code_verifier 不符時拒絕（PKCE）', async () => {
    const { code } = await login();
    const res = await exchangeToken({ code, codeVerifier: 'wrong-verifier', clientId: CLIENT_ID, redirectUri: REDIRECT_URI }, INITIAL_USERS);
    expect(res).toMatchObject({ ok: false, error: 'invalid_grant' });
  });

  it('授權碼只能使用一次', async () => {
    const { code, verifier } = await login();
    const params = { code, codeVerifier: verifier, clientId: CLIENT_ID, redirectUri: REDIRECT_URI };
    await exchangeToken(params, INITIAL_USERS);
    expect((await exchangeToken(params, INITIAL_USERS)).ok).toBe(false);
  });

  it('竄改 JWT 內容後簽章驗證失敗', async () => {
    const { code, verifier } = await login();
    const res = await exchangeToken({ code, codeVerifier: verifier, clientId: CLIENT_ID, redirectUri: REDIRECT_URI }, INITIAL_USERS);
    if (!res.ok) throw new Error('should be ok');
    const [h, p, s] = res.access_token.split('.');
    const payload = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
    payload.role = 'admin';
    const forged = btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect((await verifyJwt(`${h}.${forged}.${s}`)).ok).toBe(false);
  });
});
