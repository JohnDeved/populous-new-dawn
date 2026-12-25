#include "../original.h"

// 00435780
/* Write command, flags and target into one of the tribe's staged orders */

void __cdecl
write_staged_order(T_tribe *tribe,byte slot,byte command,short target,ushort cell,byte flags)

{
  T_order *poVar1;
  uint uVar2;
  ushort uVar3;
  byte bVar4;
  undefined1 uVar5;
  byte bStack_1;

  poVar1 = tribe->staged_orders + slot;
  poVar1->command = command;
  poVar1->flags = flags;
  poVar1->flags = flags & 0xfe;
  uVar2 = order_types[command].flags;
  if ((uVar2 & 1) == 0) {
    if ((uVar2 & 0x242) != 0) {
      poVar1->a = target;
      goto LAB_00435892;
    }
    if ((uVar2 & 4) != 0) {
      poVar1->a = target;
      poVar1->b = cell;
      goto LAB_00435892;
    }
    uVar5 = (undefined1)target;
    if ((uVar2 & 0x800) != 0) {
      poVar1->a = cell;
      *(char *)&poVar1->b = (char)((ushort)target >> 8);
      *(undefined1 *)((int)&poVar1->b + 1) = uVar5;
      goto LAB_00435892;
    }
    if ((uVar2 & 0x400) != 0) {
      *(undefined1 *)&poVar1->a = uVar5;
      goto LAB_00435892;
    }
    if ((uVar2 & 0x1000000) != 0) {
      *(undefined1 *)&poVar1->a = uVar5;
      goto LAB_00435892;
    }
    bStack_1 = (byte)(cell >> 8) & 0xfe;
    poVar1->a = ((cell & 0xfe) + 1) * 0x100;
    uVar3 = (bStack_1 + 1) * 0x100;
  }
  else {
    poVar1->a = cell * 0x100 + 0x80;
    uVar3 = (cell & 0xff00) + 0x80;
  }
  poVar1->b = uVar3;
LAB_00435892:
  if (command == 7) {
    bVar4 = poVar1->flags;
    poVar1->flags = bVar4 & 0xfb;
    bVar4 = bVar4 & 0xf3;
    poVar1->flags = bVar4;
    if (target == 0) {
      poVar1->flags = bVar4 | 4;
      poVar1->flags = bVar4 | 0xc;
      return;
    }
    if (target == 1) {
      poVar1->flags = bVar4 | 4;
      return;
    }
    if (target != 2) {
      return;
    }
    poVar1->flags = bVar4 | 8;
  }
  return;
}
