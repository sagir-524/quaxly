jest.mock('../auth', () => ({
  ACCESS_COOKIE: 'access_token',
  TokenService: class {},
}));

import type { TokenService } from '../auth';
import { RealtimeGateway, userRoom } from './realtime.gateway';

const USER = {
  id: '01a218b2-5311-7d0c-8572-86fa7f306cc0',
  isSuperadmin: false,
};

function fakeSocket(cookie?: string) {
  return {
    id: 'socket-1',
    handshake: { headers: cookie ? { cookie } : {} },
    data: {} as Record<string, unknown>,
    join: jest.fn().mockResolvedValue(undefined),
    disconnect: jest.fn(),
  };
}

function setup(verified: unknown = null) {
  const tokens = { verifyAccessToken: jest.fn().mockResolvedValue(verified) };
  const gateway = new RealtimeGateway(tokens as unknown as TokenService);
  return { gateway, tokens };
}

type GatewaySocket = Parameters<RealtimeGateway['authenticate']>[0];

describe('RealtimeGateway', () => {
  afterEach(() => jest.useRealTimers());

  it('rejects a handshake without an access-token cookie', async () => {
    const { gateway, tokens } = setup();
    const socket = fakeSocket('other=1');
    await expect(
      gateway.authenticate(socket as unknown as GatewaySocket),
    ).resolves.toBe(false);
    expect(tokens.verifyAccessToken).toHaveBeenCalledWith(undefined);
  });

  it('rejects an invalid token', async () => {
    const { gateway, tokens } = setup(null);
    const socket = fakeSocket('access_token=bad');
    await expect(
      gateway.authenticate(socket as unknown as GatewaySocket),
    ).resolves.toBe(false);
    expect(tokens.verifyAccessToken).toHaveBeenCalledWith('bad');
  });

  it("joins the user's room and disconnects when the token expires", async () => {
    jest.useFakeTimers();
    const expiresAt = new Date(Date.now() + 60_000);
    const { gateway } = setup({ ...USER, expiresAt });
    const socket = fakeSocket('access_token=good');

    await expect(
      gateway.authenticate(socket as unknown as GatewaySocket),
    ).resolves.toBe(true);
    await gateway.handleConnection(socket as unknown as GatewaySocket);

    expect(socket.join).toHaveBeenCalledWith(userRoom(USER.id));
    jest.advanceTimersByTime(59_999);
    expect(socket.disconnect).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(socket.disconnect).toHaveBeenCalledWith(true);
  });

  it('clears the expiry timer on disconnect', async () => {
    jest.useFakeTimers();
    const { gateway } = setup({
      ...USER,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const socket = fakeSocket('access_token=good');
    await gateway.authenticate(socket as unknown as GatewaySocket);
    await gateway.handleConnection(socket as unknown as GatewaySocket);

    gateway.handleDisconnect(socket as unknown as GatewaySocket);
    jest.advanceTimersByTime(60_000);
    expect(socket.disconnect).not.toHaveBeenCalled();
  });
});
