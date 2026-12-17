import API from "../api/axios";

export const searchUsers = (
  search = ""
) => {
  return API.get(
    "/users/search",
    {
      params: {
        search,
      },
    }
  );
};

export const uploadResume = (file) => {
  const formData = new FormData();
  formData.append("resume", file);

  return API.post("/users/resume", formData);
};

export const reanalyzeResume = () => {
  return API.post("/users/resume/reanalyze");
};