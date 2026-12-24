import { loginUser, registerUser } from "../services/authService";

export const authApi = {
  async login({ identifier, password }) {
    const response = await loginUser({ identifier, password });
    return response.data;
  },

  async register({ full_name, email, password }) {
    const response = await registerUser({ full_name, email, password });
    return response.data;
  },
};
