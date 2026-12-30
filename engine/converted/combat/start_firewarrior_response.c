#include "../original.h"

// 0051e9a0
/* Firewarrior reacts to a target in range with an automatic attack order */

void start_firewarrior_response(T_person *person)

{
  undefined1 uVar1;
  undefined1 uVar2;
  char cVar3;
  ushort order_index;
  int iVar4;
  undefined1 local_d;
  byte bStack_c;
  bool bStack_b;
  undefined1 uStack_8;
  undefined1 uStack_7;
  struct __attribute__((packed)) { ushort local_4; undefined1 local_2; undefined1 local_1; } frame_4;

  bStack_c = 0x20;
  cVar3 = '\0';
  local_d = 0;
  iVar4 = engagement_range(person);
  if (iVar4 != 0) {
    iVar4 = (iVar4 / 2) * 2;
    uStack_8 = (undefined1)iVar4;
    uStack_7 = (undefined1)((uint)iVar4 >> 8);
    uVar1 = (undefined1)(person->x >> 8);
    uVar2 = (undefined1)(person->y >> 8);
    bStack_b = (person_state_types[person->state].flags & 8) != 0;
    if (((person->order_state == 0x13) || (person->order_state == 0x1c)) && (person->vehicle != 0))
    {
      local_d = 1;
      bStack_b = false;
    }
    cVar3 = detect_firewarrior_target
                      (person,CONCAT13(uStack_7,CONCAT12(uStack_8,CONCAT11(uVar2,uVar1))) &
                              0xfffffefe,iVar4,iVar4,
                       CONCAT13(uStack_8,CONCAT12(uVar2,CONCAT11(uVar1,bStack_b))) & 0xfffefeff,
                       CONCAT13(uVar1,CONCAT12(bStack_b,CONCAT11(0x20,local_d))) & 0xfeffffff);
    if (cVar3 != '\0') {
      order_index = allocate_person_order();
      if (order_index != 0) {
        if (cVar3 == '\x03') {
          bStack_c = 0x22;
        }
        frame_4.local_4 = CONCAT11(uVar2,uVar1) & 0xfefe;
        frame_4.local_2 = uStack_8;
        frame_4.local_1 = uStack_8;
        fill_order(order_index,0x15,(uint *)&frame_4.local_4,bStack_c);
        person->flags2 = person->flags2 | 0x10;
        attach_person_order(person,order_index,-1);
        share_combat_order(person,(uint)order_index);
      }
    }
  }
  return;
}
