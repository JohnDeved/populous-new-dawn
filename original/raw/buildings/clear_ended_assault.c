#include "../original.h"

// 00408ed0
/* Every 4 turns clear the assault flag when no hostile person stands on the footprint */

void clear_ended_assault(T_building *building)

{
  byte bVar1;
  T_person *person;
  uint uVar2;
  bool bVar3;
  ushort uVar4;
  bool bVar5;
  char cVar6;
  uint uVar7;
  int iVar8;
  undefined4 local_334;
  struct __attribute__((packed)) { int local_32c; int local_328; int * local_324; int local_320[200]; } frame_32c;

  if (((building->building_flags & 0x10) != 0) && ((building->counter & 3) == 0)) {
    if (((building->building_flags & 2) != 0) &&
       (uVar7 = cosmetic_random * 0x24a1 + 0x24df, uVar2 = uVar7 >> 0xd,
       cosmetic_random = uVar2 | uVar7 * 0x80000, (uVar2 & 3) == 0)) {
      play_sound(building,0x34,0);
    }
    iVar8 = (int)objs0_mem[(short)building->sprite].shapes
                 [(short)((int)((int)(short)building->angle +
                               ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
    uVar4 = CONCAT11((char)(building->anchor_y >> 8),(char)(building->anchor_x >> 8));
    PART(local_334,2,2) = uVar4 & 0xfefe;
    PART(local_334,0,1) = (char)PART(local_334,2,2);
    PART(local_334,1,1) = (char)(PART(local_334,2,2) >> 8);
    PART(local_334,0,2) =
         CONCAT11(PART(local_334,1,1) - shapes[iVar8].origin_y,(char)local_334 - shapes[iVar8].origin_x)
    ;
    local_334 = CONCAT22(uVar4,(undefined2)local_334) & 0xfefeffff;
    bVar5 = false;
    footprint_cells(iVar8,local_334,frame_32c.local_320,&frame_32c.local_32c);
    frame_32c.local_328 = 0;
    if (0 < frame_32c.local_32c) {
      frame_32c.local_324 = frame_32c.local_320;
      do {
        if (bVar5) {
          return;
        }
        person = (T_person *)object_by_id[*(short *)(*frame_32c.local_324 + 6)];
        while ((person != (T_person *)0x0 && (!bVar5))) {
          if ((person->class == 1) &&
             (((person->fight == 0 && (person->vehicle == 0)) &&
              ((person_state_types[person->state].flags & 0x400) == 0)))) {
            bVar3 = true;
            if (((person->life < 1) || ((person->flags2 & 0x10000) != 0)) ||
               (cVar6 = objects_allied((T_object *)person,(T_object *)building), cVar6 != '\0')) {
LAB_004090e6:
              bVar3 = false;
            }
            else {
              if (((person->tribe == building->tribe) || (person->tribe == -1)) ||
                 ((iVar8 = spy_shows_tribe(person,(int)building->tribe), iVar8 != 0 ||
                  ((iVar8 = spy_shows_tribe((T_person *)building,(int)person->tribe), iVar8 != 0 ||
                   ((person->flags4 & 0x1000) != 0)))))) goto LAB_004090e6;
              bVar1 = building->model;
              if (bVar1 == 4) {
                if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                   (person->model == 7)) goto LAB_004090e8;
                goto LAB_004090e6;
              }
              if (bVar1 == 6) {
                if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
                goto LAB_004090e6;
              }
              else if ((bVar1 != 8) && (person->model == 8)) goto LAB_004090e6;
            }
LAB_004090e8:
            if (bVar3) {
              bVar5 = true;
            }
          }
          person = (T_person *)object_by_id[person->cell_next];
        }
        frame_32c.local_324 = frame_32c.local_324 + 2;
        frame_32c.local_328 = frame_32c.local_328 + 1;
      } while (frame_32c.local_328 < frame_32c.local_32c);
    }
    if (!bVar5) {
      building->building_flags = building->building_flags & 0xffef;
    }
  }
  return;
}
