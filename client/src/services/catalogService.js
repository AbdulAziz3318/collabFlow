import API from "../api/axios";

export const getDomains = () =>
  API.get("/catalog/domains");

export const getSkills = (domainId = "") =>
  API.get("/catalog/skills", {
    params: domainId ? { domainId } : {},
  });

export const getMySkills = () =>
  API.get("/catalog/skills/me");

export const selectCatalogueSkill = (
  skillId,
  data
) =>
  API.post(
    `/catalog/skills/${skillId}/select`,
    data
  );

export const removeCatalogueSkill = (
  selectionId
) =>
  API.delete(
    `/catalog/skills/selections/${selectionId}`
  );

export const submitSkillRequest = (
  data
) =>
  API.post(
    "/catalog/skills/requests",
    data
  );

export const getMySkillRequests = () =>
  API.get(
    "/catalog/skills/requests/me"
  );
