#include "../original.h"

// 0051e7b0
/* Preacher, or a Shaman under orders 4, 19 or 28: attack enemy Preachers and Shamans; a Preacher
   also preaches on the spot when threatened, or goes to free an own person from an enemy sermon */

void start_preacher_response(T_person *person)

{
  T_object *poVar1;
  undefined1 uVar2;
  undefined1 uVar3;
  char cVar4;
  ushort uVar5;
  int iVar6;
  T_object *poVar7;
  char local_16;
  undefined1 uStack_15;
  byte bStack_12;
  byte bStack_11;
  struct __attribute__((packed)) { undefined4 local_10; int local_c; int local_8; int local_4; } frame_10;

  frame_10.local_8 = 0;
  uStack_15 = 0;
  local_16 = '\0';
  iVar6 = engagement_range(person);
  if (iVar6 == 0) {
    return;
  }
  frame_10.local_4 = (iVar6 / 2) * 2;
  uVar2 = (undefined1)(person->x >> 8);
  uVar3 = (undefined1)(person->y >> 8);
  uVar5 = CONCAT11(uVar3,uVar2) & 0xfefe;
  bStack_12 = (byte)uVar5;
  bStack_11 = (byte)(uVar5 >> 8);
  if (person->model == 4) {
    cVar4 = is_sermon_running(person);
    if (cVar4 == '\0') {
      local_16 = '\x01';
    }
    else if ((person->assignment & 0x40) == 0) {
      uStack_15 = 1;
    }
  }
  cVar4 = detect_preacher_threat
                    (person,CONCAT13(bStack_11,CONCAT12(bStack_12,CONCAT11(uVar3,uVar2))) &
                            0xfffffefe,frame_10.local_4,frame_10.local_4,0,
                     CONCAT13(bStack_12,CONCAT12(uVar3,CONCAT11(uVar2,uStack_15))) & 0xfffefeff,
                     &frame_10.local_c,0,0);
  if (cVar4 == '\0') {
    if (local_16 != '\0') {
      detect_preacher_threat
                (person,CONCAT13(bStack_11,CONCAT12(bStack_12,CONCAT11(uVar3,uVar2))) & 0xfffffefe,2
                 ,2,0,CONCAT13(bStack_12,CONCAT12(uVar3,CONCAT11(uVar2,uStack_15))) & 0xfffefeff,
                 &frame_10.local_c,CONCAT13(uVar3,CONCAT12(uVar2,CONCAT11(uStack_15,local_16))) & 0xfefeffff,
                 &frame_10.local_8);
    }
    if (frame_10.local_8 != 0) goto LAB_0051e962;
    if (frame_10.local_c != 0) {
      poVar7 = (T_object *)0x0;
      if (((*(ushort *)(frame_10.local_c + 0x89) != 0) &&
          (poVar1 = object_by_id[*(ushort *)(frame_10.local_c + 0x89)], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar7 = poVar1;
      }
      if (poVar7 != (T_object *)0x0) {
        cVar4 = '\x05';
        bStack_12 = (byte)(poVar7->x >> 8) & 0xfe;
        bStack_11 = (byte)(poVar7->y >> 8) & 0xfe;
      }
    }
  }
  if (frame_10.local_8 == 0) {
    if (cVar4 == '\0') {
      return;
    }
    uVar5 = allocate_person_order();
    if (uVar5 == 0) {
      return;
    }
    frame_10.local_10 = CONCAT13((undefined1)frame_10.local_4,
                        CONCAT12((undefined1)frame_10.local_4,CONCAT11(bStack_11,bStack_12)));
    fill_order(uVar5,0x15,&frame_10.local_10,0x20);
    person->flags2 = person->flags2 | 0x10;
    attach_person_order(person,uVar5,-1);
    share_combat_order(person,(uint)uVar5);
    return;
  }
LAB_0051e962:
  uVar5 = allocate_person_order();
  if (uVar5 != 0) {
    PART(frame_10.local_10,0,2) = person->x;
    PART(frame_10.local_10,2,2) = person->y;
    fill_order(uVar5,0x20,&frame_10.local_10,0x20);
    person->flags2 = person->flags2 | 0x10;
    attach_person_order(person,uVar5,-1);
  }
  return;
}
