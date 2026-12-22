import { AccessTokenGuard } from './access-token.guard.js';

describe('AccessTokenGuard', () => {
  it('should be defined', () => {
    expect(new AccessTokenGuard()).toBeDefined();
  });
});
