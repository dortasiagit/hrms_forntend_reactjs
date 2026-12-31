export const PROFILE_DOCUMENTS = {
  profile_passport: 'Passport Attachment',
  profile_residential_status: 'Residential Status Attachment',
};

export function latestProfileDocuments(files, employeeId) {
  const matching = files.filter((file) =>
    file.ownerEmployeeId === employeeId && Object.hasOwn(PROFILE_DOCUMENTS, file.category));
  return Object.values(matching.reduce((latest, file) => {
    latest[file.category] ??= file;
    return latest;
  }, {}));
}
