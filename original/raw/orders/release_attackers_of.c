#include "../original.h"

// 0040c3a0
/* When a T_building goes, clear the orders of people on its cells attacking it; they celebrate */

void release_attackers_of(T_building *building)

{
  ushort uVar1;
  T_person *person;
  ushort uVar2;
  int iVar3;
  int *piVar4;
  int iVar5;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; int local_320[200]; } frame_324;

  uVar1 = building->id;
  iVar3 = (int)objs0_mem[(short)building->sprite].shapes
               [(short)((int)((int)(short)building->angle +
                             ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
  uVar2 = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8)) & 0xfefe;
  local_326 = (char)uVar2;
  cStack_325 = (char)(uVar2 >> 8);
  iVar5 = 0;
  shape_cells(iVar3,CONCAT22(frame_324.uStack_324,
                             CONCAT11(cStack_325 - shapes[iVar3].origin_y,
                                      local_326 - shapes[iVar3].origin_x)),frame_324.local_320,&frame_324.uStack_324);
  if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
    piVar4 = frame_324.local_320;
    do {
      for (person = (T_person *)object_by_id[*(short *)(*piVar4 + 6)]; person != (T_person *)0x0;
          person = (T_person *)object_by_id[person->cell_next]) {
        if ((((person->class == 1) && (person->state == 10)) && (person->order_state == 0x13)) &&
           (person->work_target == uVar1)) {
          clear_person_orders(person);
          if ((person->flags2 & 0x100000) == 0) {
            person->previous_state = person->state;
            empty_unit_function(person);
            person->state = 0x29;
            init_object_state((T_object *)person);
          }
          person->flags4 = person->flags4 & 0xffffff7f;
        }
      }
      piVar4 = piVar4 + 2;
      iVar5 = iVar5 + 1;
    } while (iVar5 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
  }
  return;
}
