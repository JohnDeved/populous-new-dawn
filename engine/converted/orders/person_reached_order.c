#include "../original.h"

// 0043bb60
/* Test arrival at an order's target */

byte person_reached_order(T_person *person,byte *param_2)

{
  uint uVar1;
  uint uVar2;
  int iVar3;
  byte bStack_5;
  undefined4 local_4;

  if ((order_types[*param_2].flags & 0x804) == 0) {
    local_4 = *(undefined4 *)(param_2 + 6);
  }
  else if ((order_types[*param_2].flags & 4) == 0) {
    bStack_5 = (byte)(*(ushort *)(param_2 + 6) >> 8) & 0xfe;
    local_4 = CONCAT22((bStack_5 + 1) * 0x100,((*(ushort *)(param_2 + 6) & 0xfe) + 1) * 0x100);
  }
  else {
    bStack_5 = (byte)(*(ushort *)(param_2 + 8) >> 8) & 0xfe;
    local_4 = CONCAT22((bStack_5 + 1) * 0x100,((*(ushort *)(param_2 + 8) & 0xfe) + 1) * 0x100);
  }
  if (person->vehicle == 0) {
    iVar3 = (int)((uint)(byte)person_types[person->model].field_0x2e * 0x200) >> 4;
  }
  else {
    iVar3 = (-(uint)((person->flags4 & 0x2000000) == 0) & 0xffffffc0) + 0x140;
    person = (T_person *)object_by_id[person->vehicle];
  }
  uVar1 = (int)(short)person->x - (int)(short)local_4;
  uVar2 = (int)uVar1 >> 0x1f;
  uVar2 = (uVar1 ^ uVar2) - uVar2;
  if (0x7fff < (int)uVar2) {
    uVar2 = 0xffff - uVar2;
  }
  if ((int)uVar2 < iVar3 + 0x38) {
    uVar1 = (int)(short)person->y - (int)(short)PART(local_4,2,2);
    uVar2 = (int)uVar1 >> 0x1f;
    uVar2 = (uVar1 ^ uVar2) - uVar2;
    if (0x7fff < (int)uVar2) {
      uVar2 = 0xffff - uVar2;
    }
    if ((int)uVar2 < iVar3 + 0x38) {
      return CONCAT31((int3)(uVar2 >> 8),1);
    }
  }
  return uVar2 & 0xffffff00;
}
