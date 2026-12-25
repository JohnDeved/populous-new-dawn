#include "../original.h"

// 00514110
/* Remove everything but effects, shots and spells from an effect's cell, then the effect */

void clear_effect_cell(T_object *object)

{
  int *piVar1;
  ushort uVar2;
  ushort uVar3;
  int iVar4;
  T_person **pppVar5;
  undefined2 local_2;

  local_2 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
  uVar3 = (&game_state.cells[0].first_object)[((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2];
  do {
    if (uVar3 == 0) {
      remove_object(object);
      return;
    }
    uVar2 = game_state.objects[uVar3].cell_next;
    switch(game_state.objects[uVar3].class) {
    case 1:
      if (game_state.objects[uVar3].model == 7) {
        iVar4 = (int)game_state.objects[uVar3].tribe;
        if (iVar4 < (int)(level_header.tribe_count - 1)) {
          pppVar5 = &game_state.tribes[iVar4].shaman;
          do {
            piVar1 = (int *)((int)pppVar5 + 0xc65);
            *pppVar5 = (T_person *)*piVar1;
            pppVar5 = (T_person **)((int)pppVar5 + 0xc65);
            ((T_person *)*piVar1)->tribe = (sbyte)iVar4;
            iVar4 = iVar4 + 1;
          } while (iVar4 < (int)(level_header.tribe_count - 1));
        }
        level_header.tribe_count = level_header.tribe_count - 1;
        game_state.tribes[iVar4].shaman = (T_person *)0x0;
      }
    default:
      remove_object(game_state.objects + uVar3);
    case 7:
    case 8:
    case 0xb:
      uVar3 = uVar2;
    }
  } while( true );
}
