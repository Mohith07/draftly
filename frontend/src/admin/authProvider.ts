import {
  bootstrapSession,
  getPermissions as getSessionPermissions,
  isAuthenticated,
  login as loginUser,
  logout,
  logoutAndRevoke,
} from '../utils/auth';

type loginFormType = {
  username: string;
  password: string;
};

const authProvider = {
  login: ({ username, password }: loginFormType) => {
    return loginUser(username, password).then(() => undefined);
  },
  logout: () => {
    return logoutAndRevoke().then(() => undefined);
  },
  checkError: (error: { status: number }) => {
    const status = error.status;
    if (status === 401 || status === 403) {
      logout();
      return Promise.reject();
    }
    return Promise.resolve();
  },
  checkAuth: async () => {
    if (isAuthenticated()) {
      return;
    }
    if (await bootstrapSession()) {
      return;
    }
    return Promise.reject();
  },
  getPermissions: () => {
    const role = getSessionPermissions();
    return role ? Promise.resolve(role) : Promise.reject();
  },
};

export default authProvider;
