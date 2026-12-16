import "../dist/index.js";

using TypeSpec.Reflection;

namespace Kattebak.Permissions;

extern dec permissionSet(
  target: Namespace | Operation,
  permission: EnumMember
);

extern dec tlmOnly(target: Namespace | Operation);
