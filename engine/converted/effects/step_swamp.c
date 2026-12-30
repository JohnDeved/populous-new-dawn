#include "../original.h"

// 00511400
/* Swamp: every 4 turns drown anyone on foot, own people too; gone after 10 */

void step_swamp(T_object *object)

{
  int iVar1;
  T_object *object_00;
  bool bVar2;
  short sVar3;
  uint uVar4;
  undefined2 local_14;
  undefined2 local_12;
  uint local_10;
  int local_c;
  int local_8;
  int local_4;

  bVar2 = false;
  local_4 = 0;
  local_8 = 0;
  local_10 = (CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfffe) & 0xfffffeff;
  sVar3 = *(short *)&object->field_0x6c + -1;
  PART(local_14,0,1) = (char)local_10;
  PART(local_14,0,1) = (char)local_14 + -2;
  PART(local_14,1,1) = (char)(local_10 >> 8);
  *(short *)&object->field_0x6c = sVar3;
  local_14 = CONCAT11(PART(local_14,1,1) + -2,(char)local_14);
  if (0 < sVar3) {
    if ((object->flags4 & 0x10) == 0) {
      play_sound(object,0xaa,0x40);
    }
    if ((((byte)game_state.game_flags & 2) != 0) || ((object->counter & 3) != 0)) goto LAB_0051161f;
    local_c = 3;
    local_12 = local_14;
    do {
      if (bVar2) break;
      local_10 = 3;
      do {
        if (bVar2) break;
        uVar4 = (local_12 & 0xfe) * 2 | local_12 & 0xfe00;
        iVar1 = uVar4 * 4;
        if (((&game_state.cells[0].cliff)[iVar1] < 0x80) &&
           ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 2) == 0)) {
          local_8 = local_8 + 1;
        }
        else {
          local_4 = local_4 + 1;
        }
        object_00 = object_by_id[(short)(&game_state.cells[0].first_object)[uVar4 * 2]];
        while ((object_00 != (T_object *)0x0 && (!bVar2))) {
          if (((object_00->class == 1) &&
              (((uVar4 = object_00->flags2, (uVar4 & 2) == 0 &&
                (*(short *)&object_00->field_0x9f == 0)) && ((object_00->flags4 & 0x400) == 0)))) &&
             (((movement_types[object_00->physics].field_0x18 & 2) == 0 && ((uVar4 & 0x100000) == 0)
              ))) {
            if ((object_00->flags4 & 0x800) == 0) {
              object_00->flags2 = uVar4 & 0xffefffff;
              object_00->field_0x7d = object_00->state;
              empty_unit_function(object_00);
              object_00->state = 0x1b;
              init_object_state(object_00);
              note_attacker_tribe(object_00,object->tribe);
              sVar3 = *(short *)&object->field_0x70 + 1;
              *(short *)&object->field_0x70 = sVar3;
              if (swamp_people <= sVar3) {
                bVar2 = true;
              }
            }
            else {
              delete_object(object_00);
            }
          }
          object_00 = object_by_id[object_00->cell_next];
        }
        local_12 = CONCAT11(PART(local_12,1,1),(char)local_12 + '\x02');
        local_10 = local_10 + -1;
      } while (local_10 != 0);
      local_c = local_c + -1;
      local_12 = CONCAT11(PART(local_12,1,1) + '\x02',(char)local_14);
    } while (local_c != 0);
    if (local_4 <= local_8) goto LAB_0051161f;
  }
  bVar2 = true;
LAB_0051161f:
  if (bVar2) {
    delete_object(object);
  }
  return;
}
