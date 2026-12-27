#include "../original.h"

// 0043d7d0
/* Test for enemies on foot in a building's footprint */

char challenged_footprint(T_person *person,byte param_2)

{
  undefined1 uVar1;
  undefined1 uVar2;
  T_person *person_00;
  byte bVar3;
  int iVar4;
  uint uVar5;
  ushort uVar6;
  int iVar7;
  uint *puVar8;
  char local_327;
  char local_326;
  char cStack_325;
  struct __attribute__((packed)) { undefined2 uStack_324; undefined2 uStack_322; uint local_320[200]; } frame_324;

  local_327 = '\0';
  if (person->class == 2) {
    uVar1 = person->tree_delay;
    uVar5 = (uint)objs0_mem[(short)person->sprite].shapes
                  [(short)((int)((int)(short)person->angle +
                                ((int)(short)person->angle >> 0x1f & 0x1ffU)) >> 9)];
    uVar2 = person->previous_state;
    uVar6 = CONCAT11(uVar2,uVar1);
    local_326 = (char)(uVar6 & 0xfefe);
    cStack_325 = (char)((uVar6 & 0xfefe) >> 8);
    uVar6 = CONCAT11(cStack_325 - shapes[uVar5].origin_y,local_326 - shapes[uVar5].origin_x);
  }
  else {
    uVar6 = person->anchor_x;
    uVar5 = (uint)(byte)person->immediate_order;
  }
  iVar7 = 0;
  footprint_cells(uVar5,uVar6,frame_324.local_320,&frame_324.uStack_324);
  if (0 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324)) {
    puVar8 = frame_324.local_320;
    do {
      if (local_327 != '\0') {
        return local_327;
      }
      for (person_00 = (T_person *)object_by_id[*(short *)(*puVar8 + 6)]; person_00 != (T_person *)0x0;
          person_00 = (T_person *)object_by_id[person_00->cell_next]) {
        if (((((person_00->class == 1) && (bVar3 = person_00->tribe, bVar3 != 0xff)) &&
             (param_2 != bVar3)) && ((person_00->vehicle == 0 && (person_00->model != 8)))) &&
           (((person_00->flags2 & 0x10000) == 0 && ((person_00->flags4 & 0x1000) == 0)))) {
          if (((param_2 == 0xff) || (bVar3 == 0xff)) || (param_2 == bVar3)) {
            bVar3 = 1;
          }
          else {
            bVar3 = game_state.alliances[(char)param_2] & '\x01' << (bVar3 & 0x1f);
          }
          if ((bVar3 == 0) && (iVar4 = spy_shows_tribe(person_00,(int)(char)param_2), iVar4 == 0)) {
            local_327 = '\x01';
            break;
          }
        }
      }
      puVar8 = puVar8 + 2;
      iVar7 = iVar7 + 1;
    } while (iVar7 < CONCAT22(frame_324.uStack_322,frame_324.uStack_324));
  }
  return local_327;
}
