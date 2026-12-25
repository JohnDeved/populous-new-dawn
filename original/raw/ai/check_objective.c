#include "../original.h"

// 004e5030
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Test one level objective and set its flags */

undefined4 check_objective(ushort *param_1,int param_2,int param_3,int param_4)

{
  T_building *pbVar1;
  bool bVar2;
  byte bVar3;
  uint *puVar5;
  uint uVar6;
  int iVar7;
  ushort *puVar8;
  int iVar9;
  ushort local_a;
  byte local_8;
  byte bStack_7;
  byte bVar4;

  bVar3 = (byte)param_4;
  bVar4 = (byte)param_3;
  switch((char)objective_table[param_2][0]) {
  case '\x01':
    if (*(int *)(&DAT_0089ce80 + objective_table[param_2][1] * 0xc65) == 0) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\x02':
    bVar2 = true;
    if (1 < game_state.tribe_count) {
      puVar5 = &game_state.tribes[1].people_count;
      iVar9 = game_state.tribe_count - 1;
      do {
        if (*puVar5 != 0) {
          bVar2 = false;
        }
        puVar5 = (uint *)((int)puVar5 + 0xc65);
        iVar9 = iVar9 + -1;
      } while (iVar9 != 0);
    }
    if (bVar2) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\x03':
    iVar9 = 0;
    if (1 < game_state.tribe_count) {
      iVar7 = game_state.tribe_count - 1;
      puVar8 = param_1;
      do {
        puVar8 = puVar8 + 1;
        iVar9 = iVar9 + (uint)*puVar8;
        iVar7 = iVar7 + -1;
      } while (iVar7 != 0);
    }
    if (objective_table[param_2][1] <= iVar9) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\x04':
    _DAT_0089c691 = 0;
    DAT_0089cf13 = false;
    for (pbVar1 = game_state.tribes[player_tribe].buildings; pbVar1 != (T_building *)0x0;
        pbVar1 = (T_building *)pbVar1->next_in_list) {
      if (pbVar1->state == 2) {
        local_a = CONCAT11((char)(pbVar1->y >> 8),(char)(pbVar1->x >> 8)) & 0xfefe;
        uVar6 = objective_table[param_2][1] & 0xff;
        local_8 = (byte)local_a;
        iVar9 = local_8 - uVar6;
        if (iVar9 < 0) {
          iVar9 = uVar6 - local_8;
        }
        if (0x80 < iVar9) {
          iVar9 = 0x100 - iVar9;
        }
        iVar7 = objective_table[param_2][3] * 2;
        if (iVar9 <= iVar7) {
          bStack_7 = (byte)(local_a >> 8);
          uVar6 = (uint)objective_table[param_2][1] >> 8 & 0xff;
          iVar9 = bStack_7 - uVar6;
          if (iVar9 < 0) {
            iVar9 = uVar6 - bStack_7;
          }
          if (0x80 < iVar9) {
            iVar9 = 0x100 - iVar9;
          }
          if (iVar9 <= iVar7) {
            if (pbVar1->model == 4) {
              DAT_0089cf13 = true;
            }
            _DAT_0089c691 = _DAT_0089c691 + (uint)unit_type_array_building[pbVar1->model].slots;
          }
        }
      }
    }
    DAT_0089cf12 = 1;
    if (((bool)DAT_0089cf13) && (objective_table[param_2][2] <= _DAT_0089c691)) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\x05':
    bVar2 = true;
    if (1 < game_state.tribe_count) {
      puVar5 = &game_state.tribes[1].people_count;
      iVar9 = game_state.tribe_count - 1;
      do {
        if (*puVar5 != 0) {
          bVar2 = false;
        }
        puVar5 = (uint *)((int)puVar5 + 0xc65);
        iVar9 = iVar9 + -1;
      } while (iVar9 != 0);
    }
    if ((bVar2) && (wild_people_count == 0)) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\x06':
    if (objective_table[param_2][1] <= (int)game_state.tribes[player_tribe].people_count) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\a':
    bVar2 = true;
    if (1 < game_state.tribe_count) {
      puVar5 = &game_state.tribes[1].people_count;
      iVar9 = game_state.tribe_count - 1;
      do {
        if (*puVar5 != 0) {
          bVar2 = false;
        }
        puVar5 = (uint *)((int)puVar5 + 0xc65);
        iVar9 = iVar9 + -1;
      } while (iVar9 != 0);
    }
    if ((bVar2) && ((param_1[4] & 8) == 0)) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
    break;
  case '\b':
    iVar9 = 0;
    for (pbVar1 = game_state.tribes[player_tribe].buildings; pbVar1 != (T_building *)0x0;
        pbVar1 = (T_building *)pbVar1->next_in_list) {
      if ((pbVar1->state == 2) && ((uint)pbVar1->model == objective_table[param_2][1])) {
        iVar9 = iVar9 + 1;
      }
    }
    if (objective_table[param_2][2] <= iVar9) {
      if (param_4 != 0) {
        load_level_flags = load_level_flags | 1 << (bVar3 & 0x1f);
      }
      if (param_3 != 0) {
        param_1[4] = param_1[4] | 1 << (bVar4 & 0x1f);
      }
      return 1;
    }
  }
  return 0;
}
