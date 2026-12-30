#include "../original.h"

// 004c6a20
/* Computer Blast at enemies near water */

uint cast_shore_blast(T_tribe *tribe)

{
  int iVar1;
  int iVar2;
  int iVar3;
  int iVar4;
  ushort uVar5;
  T_object *object;
  int iVar6;
  int iVar7;
  undefined4 local_16;
  char local_12;
  char cStack_11;
  int local_c;
  uint local_4;

  local_4 = 0;
  if (((((int)tribe->index + game_state.turn + 7 & 0x1f) == 0) &&
      (object = tribe_get_shaman(tribe), object != (T_object *)0x0)) &&
     (iVar6 = can_afford_shore_blast(tribe,(int)object), iVar6 != 0)) {
    local_c = 0x18;
    local_16 = CONCAT31(((B3 *)((uint8_t *)&(local_16) + 1))->v,(char)(object->x >> 8)) & 0xfffffffe;
    local_16 = CONCAT22(PART(local_16,2,2),CONCAT11((char)(object->y >> 8),(undefined1)local_16)) &
               0xfffffeff;
    do {
      uVar5 = spiral_cell(local_16,local_c,0);
      local_16 = CONCAT22(uVar5,(undefined2)local_16);
      iVar6 = ((uVar5 & 0xfe) * 2 | uVar5 & 0xfe00) * 4;
      local_12 = (char)uVar5;
      cStack_11 = (char)(uVar5 >> 8);
      iVar1 = ((CONCAT11(cStack_11 + '\x02',local_12) & 0xfe) * 2 |
              CONCAT11(cStack_11 + '\x02',local_12) & 0xfe00) * 4;
      iVar2 = ((CONCAT11(cStack_11 + -2,local_12) & 0xfe) * 2 |
              CONCAT11(cStack_11 + -2,local_12) & 0xfe00) * 4;
      iVar3 = ((CONCAT11(cStack_11,local_12 + '\x02') & 0xfe) * 2 |
              CONCAT11(cStack_11,local_12 + '\x02') & 0xfe00) * 4;
      iVar4 = ((CONCAT11(cStack_11,local_12 + -2) & 0xfe) * 2 |
              CONCAT11(cStack_11,local_12 + -2) & 0xfe00) * 4;
      if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 0x3c) == 0) {
        if ((terrain_categories[(&game_state.cells[0].category)[iVar6] & 0xf].kind & 1) != 0) {
          iVar7 = -1;
          if ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 0x3c) == 0) {
            if ((terrain_categories[(&game_state.cells[0].category)[iVar2] & 0xf].kind & 0x3c) == 0)
            {
              if ((terrain_categories[(&game_state.cells[0].category)[iVar3] & 0xf].kind & 0x3c) ==
                  0) {
                if ((terrain_categories[(&game_state.cells[0].category)[iVar4] & 0xf].kind & 0x3c)
                    != 0) {
                  iVar7 = 3;
                }
              }
              else {
                iVar7 = 2;
              }
            }
            else {
              iVar7 = 1;
            }
          }
          else {
            iVar7 = 0;
          }
          goto joined_r0x004c6ce5;
        }
      }
      else {
        iVar7 = -1;
        if ((terrain_categories[(&game_state.cells[0].category)[iVar1] & 0xf].kind & 2) == 0) {
          if ((terrain_categories[(&game_state.cells[0].category)[iVar2] & 0xf].kind & 2) == 0) {
            if ((terrain_categories[(&game_state.cells[0].category)[iVar3] & 0xf].kind & 2) == 0) {
              if ((terrain_categories[(&game_state.cells[0].category)[iVar4] & 0xf].kind & 2) != 0)
              {
                iVar7 = 3;
              }
            }
            else {
              iVar7 = 2;
            }
          }
          else {
            iVar7 = 1;
          }
        }
        else {
          iVar7 = 0;
        }
joined_r0x004c6ce5:
        if ((iVar7 != -1) && (iVar6 = score_blast_cell(tribe,iVar6 + 0x8a03e4), 0 < iVar6)) {
          switch(iVar7) {
          case 0:
            cStack_11 = cStack_11 + -2;
            break;
          case 1:
            cStack_11 = cStack_11 + '\x02';
            break;
          case 2:
            local_12 = local_12 + -2;
            break;
          case 3:
            local_12 = local_12 + '\x02';
          }
          iVar6 = can_shaman_cast(object);
          if ((iVar6 != 0) && (iVar6 = computer_spell_allowed(object,2), iVar6 != 0)) {
            cast_computer_spell(tribe,2,CONCAT11(cStack_11,local_12));
            local_4 = 1;
          }
        }
      }
      local_c = local_c + 1;
    } while (local_c < 0x4f);
  }
  return local_4;
}
