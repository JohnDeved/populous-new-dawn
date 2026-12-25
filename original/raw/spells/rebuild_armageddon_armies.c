#include "../original.h"

// 00477890
/* Delete all people and create each T_tribe again, scaled to at most 120 */

undefined4 rebuild_armageddon_armies(int param_1)

{
  byte *pbVar1;
  T_object *poVar2;
  T_object *poVar3;
  char cVar4;
  short sVar5;
  T_object *poVar6;
  T_person *ppVar7;
  int iVar8;
  short *psVar9;
  int iVar10;
  int iVar11;
  short *psVar12;
  int local_54;
  int local_50;
  int local_4c;
  short local_48 [36];

  iVar10 = 0;
  iVar11 = 1;
  if (game_state.tribe_count != 0) {
    psVar12 = local_48;
    iVar8 = 0x89d1c8;
    do {
      cVar4 = is_tribe_out(iVar10);
      if ((cVar4 == '\0') && (iVar11 < *(int *)(iVar8 + 0x91d))) {
        iVar11 = *(int *)(iVar8 + 0x91d);
      }
      iVar10 = iVar10 + 1;
      *(undefined4 *)psVar12 = *(undefined4 *)(iVar8 + 0xa27);
      *(undefined4 *)(psVar12 + 2) = *(undefined4 *)(iVar8 + 0xa2b);
      *(undefined4 *)(psVar12 + 4) = *(undefined4 *)(iVar8 + 0xa2f);
      *(undefined4 *)(psVar12 + 6) = *(undefined4 *)(iVar8 + 0xa33);
      psVar12[8] = *(short *)(iVar8 + 0xa37);
      psVar12 = psVar12 + 9;
      iVar8 = iVar8 + 0xc65;
    } while (iVar10 < (int)(uint)game_state.tribe_count);
  }
  if (iVar11 < 0x79) {
    iVar11 = 0x1000;
  }
  else {
    iVar11 = (int)(0x78000 / (longlong)iVar11);
  }
  iVar10 = 0;
  poVar2 = objects_active;
  poVar6 = first_object;
  if (game_state.tribe_count != 0) {
    psVar12 = local_48 + 1;
    do {
      cVar4 = is_tribe_out(iVar10);
      if (cVar4 == '\0') {
        iVar8 = 1;
        psVar9 = psVar12;
        do {
          if (((iVar8 == 1) || (iVar8 == 7)) || (iVar8 == 8)) {
            *psVar9 = 0;
          }
          else if ((0 < *psVar9) &&
                  (sVar5 = (short)(*psVar9 * iVar11 >> 0xc), *psVar9 = sVar5, sVar5 < 1)) {
            *psVar9 = 1;
          }
          psVar9 = psVar9 + 1;
          iVar8 = iVar8 + 1;
        } while (iVar8 < 9);
      }
      psVar12 = psVar12 + 9;
      iVar10 = iVar10 + 1;
      poVar2 = objects_active;
      poVar6 = first_object;
    } while (iVar10 < (int)(uint)game_state.tribe_count);
  }
  while (poVar3 = poVar2, first_object = poVar6, poVar3 != (T_object *)0x0) {
    poVar2 = poVar3->next;
    if (((poVar3->class == 1) && (poVar3->tribe != -1)) && (poVar3->model != 7)) {
      delete_object(poVar3);
      poVar6 = first_object;
    }
  }
  if (poVar6 < unit_array_ptr_end_1) {
    do {
      if ((poVar6->flags2 & 1) != 0) {
        poVar6->class = 0;
        poVar6->flags2 = poVar6->flags2 & 0xfffffffe;
      }
      poVar6 = poVar6 + 1;
    } while (poVar6 < unit_array_ptr_end_1);
  }
  rebuild_object_lists();
  recount_tribes();
  local_4c = 0x89d1c8;
  local_54 = 0;
  if (game_state.tribe_count != 0) {
    local_50 = 0;
    do {
      cVar4 = is_tribe_out(local_54);
      if (cVar4 == '\0') {
        iVar11 = 1;
        do {
          iVar10 = (int)local_48[local_50 + iVar11];
          if (0 < iVar10) {
            do {
              ppVar7 = (T_person *)
                       create_object(1,(byte)iVar11,(byte)local_54,(T_position *)(local_4c + 0x911));
              if (ppVar7 != (T_person *)0x0) {
                ppVar7->flags4 = ppVar7->flags4 | 0x80;
                select_person_and_crew(ppVar7,'\0',0);
                *(byte *)&ppVar7->render_flags = (byte)ppVar7->render_flags | 0x10;
                ppVar7->flags2 = ppVar7->flags2 | 0x4000;
              }
              iVar10 = iVar10 + -1;
            } while (iVar10 != 0);
          }
          iVar11 = iVar11 + 1;
        } while (iVar11 < 9);
      }
      local_54 = local_54 + 1;
      local_50 = local_50 + 9;
      local_4c = local_4c + 0xc65;
    } while (local_54 < (int)(uint)game_state.tribe_count);
  }
  iVar11 = 0;
  recount_tribes();
  iVar10 = 0x89d1c8;
  if (game_state.tribe_count != 0) {
    do {
      cVar4 = is_tribe_out(iVar11);
      if (cVar4 == '\0') {
        cVar4 = (char)(*(int *)(iVar10 + 0x91d) / 0xb4);
        *(char *)(param_1 + 0x7c + iVar11) = cVar4;
        if (cVar4 == '\0') {
          *(undefined1 *)(param_1 + 0x7c + iVar11) = 1;
        }
        if (*(int *)(iVar10 + 0x89d) == 0) {
          iVar8 = create_person_with_burst(7,iVar11,iVar10 + 0x911,0);
          *(int *)(iVar10 + 0x89d) = iVar8;
          if (iVar8 != 0) {
            *(undefined2 *)(iVar8 + 0x5d) = 0;
          }
        }
        ppVar7 = *(T_person **)(iVar10 + 0x89d);
        if (ppVar7 != (T_person *)0x0) {
          if (ppVar7->vehicle != 0) {
            leave_vehicle(ppVar7,'\x01');
          }
          move_object(*(T_object **)(iVar10 + 0x89d),(T_position *)(iVar10 + 0x911));
          pbVar1 = (byte *)(*(int *)(iVar10 + 0x89d) + 0x35);
          *pbVar1 = *pbVar1 | 0x10;
          pbVar1 = (byte *)(*(int *)(iVar10 + 0x89d) + 0x36);
          *pbVar1 = *pbVar1 | 0x40;
          create_ghost_puff(*(T_object **)(iVar10 + 0x89d),'\0');
        }
      }
      iVar11 = iVar11 + 1;
      iVar10 = iVar10 + 0xc65;
    } while (iVar11 < (int)(uint)game_state.tribe_count);
  }
  return 1;
}
