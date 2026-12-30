#include "../original.h"

// 0051e5e0
/* Brave or Warrior reacts to an enemy in range with an automatic attack order */

void start_combat_response(T_person *person)

{
  undefined1 uVar1;
  undefined1 uVar2;
  char cVar3;
  ushort order_index;
  int iVar4;
  undefined1 local_d;
  char cStack_c;
  byte bStack_b;
  undefined1 uStack_8;
  undefined1 uStack_7;
  struct __attribute__((packed)) { ushort local_4; undefined1 local_2; undefined1 local_1; } frame_4;

  bStack_b = 0x20;
  cVar3 = '\0';
  local_d = 0;
  cStack_c = '\0';
  iVar4 = engagement_range(person);
  if (iVar4 != 0) {
    iVar4 = (iVar4 / 2) * 2;
    uStack_8 = (undefined1)iVar4;
    uStack_7 = (undefined1)((uint)iVar4 >> 8);
    uVar1 = (undefined1)(person->x >> 8);
    uVar2 = (undefined1)(person->y >> 8);
    if (((person_state_types[person->state].flags & 8) != 0) && (person->vehicle == 0)) {
      local_d = 1;
      cStack_c = '\x01';
    }
    cVar3 = detect_combat_threat
                      (person,CONCAT13(uStack_7,CONCAT12(uStack_8,CONCAT11(uVar2,uVar1))) &
                              0xfffffefe,iVar4,iVar4,
                       CONCAT13(uVar1,CONCAT12(0x20,CONCAT11(cStack_c,local_d))) & 0xfeffffff,
                       CONCAT13(uVar2,CONCAT12(uVar1,CONCAT11(0x20,cStack_c))) & 0xfefeffff);
    if (cVar3 != '\0') {
      order_index = allocate_person_order();
      if (order_index != 0) {
        if (cStack_c != '\0') {
          bStack_b = 0x30;
        }
        if (cVar3 == '\x03') {
          bStack_b = bStack_b | 2;
        }
        frame_4.local_4 = CONCAT11(uVar2,uVar1) & 0xfefe;
        frame_4.local_2 = uStack_8;
        frame_4.local_1 = uStack_8;
        fill_order(order_index,0x15,(uint *)&frame_4.local_4,bStack_b);
        person->flags2 = person->flags2 | 0x10;
        attach_person_order(person,order_index,-1);
        share_combat_order(person,(uint)order_index);
      }
    }
  }
  return;
}
