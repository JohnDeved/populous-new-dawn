#include "../original.h"

// 00494f50
/* Tell all searches in reach about new wood */

void add_timber_to_searches(T_object *object)

{
  ushort *b;
  T_timber_candidate *ptVar1;
  bool bVar2;
  int iVar3;
  int iVar4;
  int iVar5;
  T_timber_candidate *ptVar6;
  T_timber_candidate *ptVar7;
  int iVar8;
  short sVar9;
  byte local_10;
  byte bStack_f;
  undefined2 local_e;
  byte bStack_b;
  undefined2 local_a;
  struct __attribute__((packed)) { short local_8; short local_6; int local_4; } frame_8;

  frame_8.local_4 = 0;
  iVar8 = 0x93a7a0;
  if (0 < (int)PART(game_state,644600,4)) {
    do {
      if ((*(byte *)(iVar8 + 3) & 1) != 0) {
        b = &object->x;
        frame_8.local_4 = frame_8.local_4 + 1;
        local_e = CONCAT11((char)(object->y >> 8),(char)(*b >> 8));
        bVar2 = true;
        if ((((((byte)session_flags & 8) == 0) && (*(sbyte *)(iVar8 + 2) == player_tribe)) &&
            (((byte)level_flags & 4) != 0)) &&
           (((&game_state.cells[0].flags)[(local_e & 0xfe) * 2 | local_e & 0xfe00] & 8) == 0)) {
          bVar2 = false;
        }
        if (bVar2) {
          bStack_b = (byte)(*(ushort *)(iVar8 + 4) >> 8) & 0xfe;
          frame_8.local_8 = ((*(ushort *)(iVar8 + 4) & 0xfe) + 1) * 0x100;
          frame_8.local_6 = (bStack_b + 1) * 0x100;
          iVar3 = calc_distance_toroidal(&frame_8.local_8,(short *)b);
          if (iVar3 < (char)(&DAT_005ca2df)[*(char *)(iVar8 + 1) * 2] * 0x200) {
            local_10 = (byte)*(undefined2 *)(iVar8 + 4);
            local_a = CONCAT11((char)(object->y >> 8),(char)(*b >> 8)) & 0xfcfc;
            iVar3 = (uint)(byte)local_a - (uint)local_10;
            if (iVar3 < 0) {
              iVar3 = (uint)local_10 - (uint)(byte)local_a;
            }
            if (0x80 < iVar3) {
              iVar3 = 0x100 - iVar3;
            }
            bStack_f = (byte)((ushort)*(undefined2 *)(iVar8 + 4) >> 8);
            iVar4 = (uint)PART(local_a,1,1) - (uint)bStack_f;
            if (iVar4 < 0) {
              iVar4 = (uint)bStack_f - (uint)PART(local_a,1,1);
            }
            if (0x80 < iVar4) {
              iVar4 = 0x100 - iVar4;
            }
            iVar5 = iVar4;
            if (iVar3 < iVar4) {
              iVar5 = iVar3;
              iVar3 = iVar4;
            }
            ptVar6 = (T_timber_candidate *)0x0;
            bVar2 = false;
            sVar9 = (short)iVar3 + (short)(iVar5 / 2);
            for (ptVar7 = *(T_timber_candidate **)(iVar8 + 0x14); ptVar7 != (T_timber_candidate *)0x0;
                ptVar7 = ptVar7->next) {
              if (ptVar7->cell == local_a) {
                bVar2 = true;
                break;
              }
              if (ptVar7->cost < sVar9) {
                ptVar6 = ptVar7;
              }
            }
            if (!bVar2) {
              iVar3 = 0;
              ptVar7 = game_state.timber_candidates;
              do {
                iVar4 = iVar3;
                if ((ptVar7->flags & 1) == 0) break;
                iVar3 = iVar3 + 1;
                ptVar7 = ptVar7 + 1;
                iVar4 = -1;
              } while (iVar3 < 0x1e00);
              if (iVar4 != -1) {
                ptVar7->flags = 1;
                ptVar7->cell = local_a;
                ptVar7->cost = sVar9;
                if (iVar4 != -1) {
                  ptVar7 = (T_timber_candidate *)(iVar4 * 0xe + 0x93b2e0);
                  if (ptVar6 == (T_timber_candidate *)0x0) {
                    game_state.timber_candidates[iVar4].previous = (T_timber_candidate *)0x0;
                    game_state.timber_candidates[iVar4].next = *(T_timber_candidate **)(iVar8 + 0x14);
                    *(T_timber_candidate **)(iVar8 + 0x14) = ptVar7;
                    ptVar1 = game_state.timber_candidates[iVar4].next;
                  }
                  else {
                    ptVar1 = ptVar6->next;
                    ptVar6->next = ptVar7;
                    game_state.timber_candidates[iVar4].previous = ptVar6;
                    game_state.timber_candidates[iVar4].next = ptVar1;
                  }
                  if (ptVar1 != (T_timber_candidate *)0x0) {
                    ptVar1->previous = ptVar7;
                  }
                  *(short *)(iVar8 + 8) = *(short *)(iVar8 + 8) + 1;
                  *(short *)(iVar8 + 10) = *(short *)(iVar8 + 10) + 1;
                  PART(game_state,644608,4) = PART(game_state,644608,4) + 1;
                }
              }
            }
          }
        }
      }
      iVar8 = iVar8 + 0x18;
    } while (frame_8.local_4 < (int)PART(game_state,644600,4));
  }
  return;
}
