#include "../original.h"

// 00432160
/* Keep the place of a deleted alert for 200 or 800 turns */

void remember_closed_alert(int param_1)

{
  ushort uVar1;
  ushort *puVar2;
  int iVar3;
  uint uVar4;
  int local_4;

  if (DAT_006841e4 < '\x10') {
    local_4 = 0;
    puVar2 = closed_alerts;
    DAT_006841e4 = DAT_006841e4 + '\x01';
    do {
      if ((puVar2[1] & 0x3fff) == 0) break;
      local_4 = local_4 + 1;
      puVar2 = puVar2 + 2;
    } while (local_4 < 0x10);
  }
  else {
    iVar3 = 0;
    puVar2 = closed_alerts;
    uVar4 = 0xfffffff;
    do {
      if ((puVar2[1] & 0x3fff) < uVar4) {
        uVar4 = puVar2[1] & 0x3fff;
        local_4 = iVar3;
      }
      iVar3 = iVar3 + 1;
      puVar2 = puVar2 + 2;
    } while (iVar3 < 0x10);
  }
  closed_alerts[local_4 * 2] = *(ushort *)(param_1 + 0x14);
  uVar1 = (ushort)CONCAT31((uint3)((byte)(closed_alerts[local_4 * 2 + 1] >> 8) & 0xc0),200);
  closed_alerts[local_4 * 2 + 1] = uVar1;
  if ((*(byte *)(param_1 + 0x22) & 0x80) != 0) {
    closed_alerts[local_4 * 2 + 1] = uVar1 << 2 | uVar1 & 0xc000;
  }
  return;
}
