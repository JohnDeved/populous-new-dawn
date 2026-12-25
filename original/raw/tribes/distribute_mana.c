#include "../original.h"

// 0041a590
/* Give a tribe's mana to training buildings and spells */

void distribute_mana(T_tribe *tribe)

{
  ushort uVar1;
  T_building *pbVar2;
  T_object *poVar3;
  T_object *poVar4;
  bool bVar5;
  byte bVar6;
  short sVar7;
  int iVar8;
  int iVar9;
  undefined3 extraout_var;
  undefined3 extraout_var_00;
  uint uVar10;
  uint uVar11;
  int iVar12;
  uint uVar13;
  uint uVar14;
  int *piVar15;
  T_spell_type *psVar16;
  uint local_2c;
  struct __attribute__((packed)) { int local_28; int local_24; int local_20; T_spell_type * local_1c; int local_18; int local_14; uint local_10; int local_c; uint local_8; int local_4; } frame_28;

  frame_28.local_1c = (T_spell_type *)0x0;
  frame_28.local_24 = 0;
  iVar12 = (int)tribe->index;
  frame_28.local_8 = (uint)(game_state.tribes + player_tribe == tribe);
  if (frame_28.local_8 != 0) {
    session_flags_2 = session_flags_2 & 0xfffffffe;
  }
  if (tribe->mana_release_delay == 0) {
    iVar8 = tribe->mana_pending;
    if (iVar8 != 0) {
      if (tribe->mana_release_rate == 0) {
        if (iVar8 / 0x5dc < 0x18) {
          sVar7 = (short)(iVar8 / 0x18);
          tribe->mana_release_rate = sVar7;
          if (sVar7 < 1) {
            tribe->mana_release_rate = 1;
          }
        }
        else {
          tribe->mana_release_rate = 0x5dc;
        }
        if (0xf0 < iVar8 / 0x5dc) {
          tribe->mana_release_rate = (short)(iVar8 / 0xf0);
        }
      }
      iVar9 = (int)tribe->mana_release_rate;
      if (iVar8 < tribe->mana_release_rate) {
        iVar9 = iVar8;
      }
      tribe->mana_available = tribe->mana_available + iVar9;
      tribe->mana_pending = iVar8 - iVar9;
      if (iVar8 - iVar9 == 0) {
        tribe->mana_release_rate = 0;
      }
    }
  }
  else {
    tribe->mana_release_delay = tribe->mana_release_delay + -1;
  }
  if (tribe->mana_available != 0) {
    pbVar2 = tribe->buildings;
    frame_28.local_10 = 0;
    frame_28.local_20 = 0;
    for (; pbVar2 != (T_building *)0x0; pbVar2 = (T_building *)pbVar2->next_in_list) {
      if ((unit_type_array_building[pbVar2->model].flags & 1) != 0) {
        pbVar2->flags3 = pbVar2->flags3 & 0xffffefff;
        if ((pbVar2->building_flags & 0x80) == 0) {
          uVar1 = pbVar2->stored_mana;
          if (uVar1 != 0) {
            uVar13 = 100;
            if (uVar1 < 100) {
              uVar13 = (uint)uVar1;
            }
            tribe->mana_available = tribe->mana_available + uVar13;
            pbVar2->stored_mana = pbVar2->stored_mana - (short)uVar13;
          }
        }
        else {
          pbVar2->growth = (ushort)frame_28.local_10;
          frame_28.local_20 = frame_28.local_20 + 1;
          frame_28.local_10 = (uint)pbVar2->id;
        }
      }
    }
    if (frame_28.local_20 != 0) {
      iVar8 = tribe->mana_available * 0x80;
      iVar8 = iVar8 + (iVar8 >> 0x1f & 0xffU);
      frame_28.local_1c = (T_spell_type *)(iVar8 >> 8);
      uVar13 = (uint)(CONCAT44(iVar8 >> 0x1f,frame_28.local_1c) / (longlong)frame_28.local_20);
      if (uVar13 != 0) {
        for (poVar3 = object_by_id[frame_28.local_10]; poVar3 != (T_object *)0x0;
            poVar3 = object_by_id[*(short *)&poVar3->field_0xa0]) {
          if ((int)uVar13 < 1) {
            uVar10 = (uint)*(ushort *)&poVar3->field_0x98;
            local_2c = uVar13;
            if (-uVar10 != uVar13 && (int)uVar10 <= (int)-uVar13) {
              local_2c = -uVar10;
            }
          }
          else {
            local_2c = (uint)*(ushort *)&poVar3->field_0x98;
            local_2c = *(ushort *)&poVar3->field_0x96 - local_2c;
            uVar14 = (uint)(*(ushort *)&poVar3->field_0x96 >> 5);
            uVar10 = uVar13;
            if ((int)uVar14 < (int)uVar13) {
              uVar10 = uVar14;
            }
            if (((int)uVar10 <= (int)local_2c) && (local_2c = uVar10, (int)uVar10 < 0x21)) {
              poVar3->flags3 = poVar3->flags3 | 0x1000;
            }
          }
          *(short *)&poVar3->field_0x98 = *(short *)&poVar3->field_0x98 + (short)local_2c;
          tribe->mana_available = tribe->mana_available - local_2c;
        }
      }
    }
    if (tribe->player_type == 1) {
      iVar12 = tribe->mana + tribe->mana_available;
      tribe->mana = iVar12;
      if (iVar12 < 0) {
        tribe->mana = 0;
      }
      if (max_mana < tribe->mana) {
        tribe->mana = max_mana;
      }
      tribe->mana_available = 0;
    }
    else {
      count_charging_spells(iVar12,&frame_28.local_28,0,&frame_28.local_c);
      if (((frame_28.local_28 != 0) && (frame_28.local_c != 0)) && (spell_table[frame_28.local_c].ideal_seconds != 0)) {
        iVar8 = (int)((uint)turns_per_second * (int)(short)spell_table[frame_28.local_c].ideal_seconds) /
                (int)(mana_turn_mask + 1);
        if (iVar8 != 0) {
          frame_28.local_24 = (spell_table[frame_28.local_c].cost * frame_28.local_28) / iVar8 + (int)frame_28.local_1c;
        }
        tribe->mana_rate_estimated = frame_28.local_24;
        if ((((PART(load_level_flags,3,1) & 4) == 0) && (game_state.tribes + player_tribe == tribe)) &&
           ((tribe->mana_rate_previous <=
             (int)(frame_28.local_24 * 0x26 + (frame_28.local_24 * 0x26 >> 0x1f & 0xffU)) >> 8 &&
            (0x59f < game_state.turn)))) {
          show_hint(0x800000,0x25d);
        }
      }
      iVar8 = tribe->mana_available;
      if (iVar8 < 1) {
        if ((iVar8 < 0) && (tribe->mana_available = -iVar8, 0 < -iVar8)) {
          do {
            iVar8 = 1;
            psVar16 = spell_table;
            bVar5 = false;
            frame_28.local_28 = 0;
            do {
              psVar16 = psVar16 + 1;
              if (((psVar16->kind != 0) &&
                  ((game_state.profiles[iVar12].spells & 1 << ((byte)iVar8 & 0x1f)) != 0)) &&
                 (0 < tribe->spell_progress[iVar8])) {
                frame_28.local_28 = frame_28.local_28 + 1;
              }
              iVar8 = iVar8 + 1;
            } while (iVar8 < 0x16);
            if (frame_28.local_28 == 0) {
              tribe->mana_available = 0;
            }
            else if (frame_28.local_28 < tribe->mana_available) {
              iVar8 = 1;
              piVar15 = tribe->spell_progress;
              frame_28.local_28 = tribe->mana_available / frame_28.local_28;
              frame_28.local_1c = spell_table;
              do {
                frame_28.local_1c = frame_28.local_1c + 1;
                piVar15 = piVar15 + 1;
                if (((frame_28.local_1c->kind != 0) &&
                    ((game_state.profiles[iVar12].spells & 1 << ((byte)iVar8 & 0x1f)) != 0)) &&
                   (0 < *piVar15)) {
                  *piVar15 = *piVar15 - frame_28.local_28;
                  iVar9 = tribe->mana_available - frame_28.local_28;
                  tribe->mana_available = iVar9;
                  if (*piVar15 < 0) {
                    bVar5 = true;
                    tribe->mana_available = iVar9 - *piVar15;
                    *piVar15 = 0;
                  }
                }
                iVar8 = iVar8 + 1;
              } while (iVar8 < 0x16);
            }
          } while (bVar5);
        }
      }
      else {
        do {
          frame_28.local_14 = 0;
          count_charging_spells(iVar12,&frame_28.local_28,&frame_28.local_4,0);
          if (frame_28.local_28 == 0) {
            if (frame_28.local_20 != 0) {
              frame_28.local_20 = 0;
              poVar4 = object_by_id[frame_28.local_10];
              for (poVar3 = poVar4; poVar3 != (T_object *)0x0;
                  poVar3 = object_by_id[*(short *)&poVar3->field_0xa0]) {
                if (*(ushort *)&poVar3->field_0x98 < *(ushort *)&poVar3->field_0x96) {
                  frame_28.local_20 = frame_28.local_20 + 1;
                }
              }
              if ((frame_28.local_20 != 0) && (uVar13 = tribe->mana_available / frame_28.local_20, 0 < (int)uVar13)) {
                for (; poVar4 != (T_object *)0x0; poVar4 = object_by_id[*(short *)&poVar4->field_0xa0]
                    ) {
                  if (*(ushort *)&poVar4->field_0x98 < *(ushort *)&poVar4->field_0x96) {
                    uVar10 = (uint)*(ushort *)&poVar4->field_0x96 -
                             (uint)*(ushort *)&poVar4->field_0x98;
                    uVar11 = (uint)(*(ushort *)&poVar4->field_0x96 >> 5);
                    uVar14 = uVar13;
                    if ((int)uVar11 < (int)uVar13) {
                      uVar14 = uVar11;
                    }
                    if (((int)uVar14 <= (int)uVar10) && (uVar10 = uVar14, (int)uVar14 < 0x21)) {
                      poVar4->flags3 = poVar4->flags3 | 0x1000;
                    }
                    *(short *)&poVar4->field_0x98 = *(short *)&poVar4->field_0x98 + (short)uVar10;
                    tribe->mana_available = tribe->mana_available - uVar10;
                  }
                }
              }
            }
            tribe->mana_available = 0;
            if (((frame_28.local_8 != 0) && (frame_28.local_20 < 1)) && (0 < frame_28.local_4)) {
              session_flags_2 = session_flags_2 | 1;
              iVar8 = mana_hint_allowed();
              if (iVar8 != 0) {
                level_flags = level_flags | 0x1000000;
                show_hint(0x4000000,0x4a3);
              }
            }
          }
          else if (frame_28.local_28 < tribe->mana_available) {
            psVar16 = spell_table;
            piVar15 = tribe->spell_progress;
            iVar8 = tribe->mana_available / frame_28.local_28;
            frame_28.local_18 = 1;
            do {
              psVar16 = psVar16 + 1;
              piVar15 = piVar15 + 1;
              if ((((psVar16->kind != 0) &&
                   ((game_state.profiles[iVar12].spells & 1 << ((byte)frame_28.local_18 & 0x1f)) != 0)) &&
                  ((psVar16->kind != 2 || ((PART(game_state.game_flags,1,1) & 1) != 0)))) &&
                 (iVar9 = spell_is_unpaused(iVar12,frame_28.local_18), iVar9 != 0)) {
                frame_28.local_24 = spell_stock_cap(frame_28.local_18);
                bVar6 = get_spell_stock(iVar12,frame_28.local_18);
                iVar9 = CONCAT31(extraout_var,bVar6);
                if (iVar9 < frame_28.local_24) {
                  *piVar15 = *piVar15 + iVar8;
                  tribe->mana_available = tribe->mana_available - iVar8;
                }
                frame_28.local_1c = (T_spell_type *)0x0;
                if (iVar9 < frame_28.local_24) {
                  do {
                    if (*piVar15 < psVar16->cost) break;
                    add_to_spell_stock(frame_28.local_18,iVar12,1);
                    frame_28.local_1c = (T_spell_type *)0x1;
                    *piVar15 = *piVar15 - psVar16->cost;
                    bVar6 = get_spell_stock(iVar12,frame_28.local_18);
                    iVar9 = CONCAT31(extraout_var_00,bVar6);
                  } while (iVar9 < frame_28.local_24);
                }
                if ((frame_28.local_1c != (T_spell_type *)0x0) && (frame_28.local_24 <= iVar9)) {
                  frame_28.local_14 = 1;
                  tribe->mana_available = tribe->mana_available + *piVar15;
                  *piVar15 = 0;
                }
              }
              frame_28.local_18 = frame_28.local_18 + 1;
            } while (frame_28.local_18 < 0x16);
          }
        } while (frame_28.local_14 != 0);
      }
      iVar8 = 1;
      psVar16 = spell_table;
      tribe->spell_progress_total = 0;
      do {
        psVar16 = psVar16 + 1;
        if ((psVar16->kind != 0) &&
           ((game_state.profiles[iVar12].spells & 1 << ((byte)iVar8 & 0x1f)) != 0)) {
          tribe->spell_progress_total = tribe->spell_progress_total + tribe->spell_progress[iVar8];
        }
        iVar8 = iVar8 + 1;
      } while (iVar8 < 0x16);
    }
  }
  tribe->mana_available = 0;
  return;
}
