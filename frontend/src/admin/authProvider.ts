import decodeJwt from 'jwt-decode';

type loginFormType = {
  username: string;
  password: string;
};

const authProvider = {
  login: ({ username, password }: loginFormType) => {
    let formData = new FormData();
    formData.append('username', username);
    formData.append('password', password);
    const request = new Request('/api/token', {
      method: 'POST',
      body: formData,
    });
    return fetch(request)
      .then(async (response) => {
        let data: any = null;
        try {
          data = await response.json();
        } catch {
          data = null;
        }
        if (!response.ok) {
          const message =
            data?.message || data?.detail || data?.error || response.statusText || 'Login failed';
          throw new Error(message);
        }
        return data;
      })
      .then(({ access_token }) => {
        const decodedToken: any = decodeJwt(access_token);
        localStorage.setItem('token', access_token);
        localStorage.setItem('permissions', decodedToken.permissions || 'user');
      });
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('permissions');
    return Promise.resolve();
  },
  checkError: (error: { status: number }) => {
    const status = error.status;
    if (status === 401 || status === 403) {
      localStorage.removeItem('token');
      return Promise.reject();
    }
    return Promise.resolve();
  },
  checkAuth: () =>
    localStorage.getItem('token') ? Promise.resolve() : Promise.reject(),
  getPermissions: () => {
    const role = localStorage.getItem('permissions');
    return role ? Promise.resolve(role) : Promise.reject();
    // localStorage.getItem('token') ? Promise.resolve() : Promise.reject(),
  },
};

export default authProvider;
