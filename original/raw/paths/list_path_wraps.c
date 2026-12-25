#include "../original.h"

// 00420dd0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* List the two or four ways round the world to a goal, starting with the shortest */

void list_path_wraps(byte *param_1)

{
  int iVar1;

  _DAT_00651352 = 0;
  DAT_0064f4a0 = 0;
  path_followers[0xa3e] = 0;
  path_followers[0xa3f] = 0;
  path_followers[0xa40] = 0;
  path_followers[0xa41] = 0;
  path_followers[0x1481] = 0;
  path_followers[0x1482] = 0;
  path_followers[0x1483] = 0;
  path_followers[0x1484] = 0;
  DAT_006513d9 = 0;
  DAT_006513da = 0;
  path_nodes[0].in_vehicle = param_1[2];
  path_nodes[1].in_vehicle = param_1[6];
  path_nodes[0].x = *param_1 + 0x1400;
  path_nodes[0].y = param_1[1] + 0x1400;
  path_nodes[1].x = param_1[4] + 0x1400;
  path_nodes[1].y = param_1[5] + 0x1400;
  if (*param_1 + 0x1480 < (uint)path_nodes[1].x) {
    (*(uint32_t *)&DAT_00651348) = -0x100;
  }
  else if (param_1[4] + 0x1480 < (uint)path_nodes[0].x) {
    (*(uint32_t *)&DAT_00651348) = 0x100;
LAB_00420ea0:
    _DAT_00651352 = 0;
  }
  else if ((uint)path_nodes[0].x < (uint)path_nodes[1].x) {
    (*(uint32_t *)&DAT_00651348) = 0;
    _DAT_00651352 = -0x100;
  }
  else {
    if ((uint)path_nodes[0].x <= (uint)path_nodes[1].x) {
      (*(uint32_t *)&DAT_00651348) = 0;
      goto LAB_00420ea0;
    }
    (*(uint32_t *)&DAT_00651348) = 0;
    _DAT_00651352 = 0x100;
  }
  if (param_1[1] + 0x1480 < (uint)path_nodes[1].y) {
    (*(uint32_t *)&DAT_0065134c) = -0x100;
  }
  else if (param_1[5] + 0x1480 < (uint)path_nodes[0].y) {
    (*(uint32_t *)&DAT_0065134c) = 0x100;
  }
  else {
    if ((uint)path_nodes[0].y < (uint)path_nodes[1].y) {
      (*(uint32_t *)&DAT_0065134c) = 0;
      iVar1 = -0x100;
      goto LAB_00420f04;
    }
    if ((uint)path_nodes[1].y < (uint)path_nodes[0].y) {
      (*(uint32_t *)&DAT_0065134c) = 0;
      iVar1 = 0x100;
      goto LAB_00420f04;
    }
    (*(uint32_t *)&DAT_0065134c) = 0;
  }
  iVar1 = 0;
LAB_00420f04:
  if ((_DAT_00651352 != (*(uint32_t *)&DAT_00651348)) && (iVar1 != (*(uint32_t *)&DAT_0065134c))) {
    _DAT_00651356 = (*(uint32_t *)&DAT_0065134c);
    _DAT_0065135c = (*(uint32_t *)&DAT_00651348);
    _DAT_00651360 = iVar1;
    _DAT_00651366 = _DAT_00651352;
    _DAT_0065136a = iVar1;
    DAT_006513d5 = 4;
    return;
  }
  DAT_006513d5 = 2;
  if (_DAT_00651352 != (*(uint32_t *)&DAT_00651348)) {
    _DAT_00651356 = (*(uint32_t *)&DAT_0065134c);
    return;
  }
  _DAT_00651352 = (*(uint32_t *)&DAT_00651348);
  _DAT_00651356 = iVar1;
  return;
}
