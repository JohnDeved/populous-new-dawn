#include "../original.h"

// 00494a20
/* Check the routes to a few found blocks and sort them by route length */

int check_timber_routes(int param_1,int param_2)

{
  short *psVar1;
  T_timber_candidate **pptVar2;
  byte bVar3;
  ushort uVar4;
  short sVar5;
  T_timber_candidate *ptVar6;
  bool bVar7;
  int iVar8;
  int iVar9;
  T_timber_candidate *ptVar10;
  T_timber_candidate *ptVar11;
  int local_c;
  int local_8;
  int local_4;

  local_c = 0;
  do {
    if ((param_2 == 0) || ((int)PART(game_state,644608,4) < 1)) {
      return local_c;
    }
    local_4 = 0;
    local_c = param_1;
    if (param_2 == 0) {
      return param_1;
    }
    do {
      if (((int)PART(game_state,644608,4) < 1) || ((int)PART(game_state,644600,4) <= local_4)) break;
      if (0x77 < local_c) {
        local_c = 0;
      }
      if ((game_state.timber_searches[local_c].flags & 1) != 0) {
        uVar4 = game_state.timber_searches[local_c].person;
        local_4 = local_4 + 1;
        if (uVar4 == 0) {
          param_2 = param_2 + -1;
          if (param_2 == 0) {
            local_c = local_c + 1;
          }
        }
        else {
          local_8 = 0;
          ptVar10 = game_state.timber_searches[local_c].first;
          while( true ) {
            if (((param_2 == 0) || (ptVar10 == (T_timber_candidate *)0x0)) ||
               (game_state.timber_searches[local_c].unchecked_count < 1)) goto LAB_00494b4f;
            if ((ptVar10->flags & 2) == 0) break;
            ptVar10 = ptVar10->next;
          }
          psVar1 = &ptVar10->cost;
          sVar5 = *psVar1;
          iVar8 = measure_timber_route
                            (game_state.timber_searches[local_c].cell,ptVar10->cell,
                             (T_person *)object_by_id[(short)uVar4],psVar1,
                             game_state.timber_searches[local_c].tribe);
          if (iVar8 == 0) {
            if (*psVar1 != sVar5) {
              local_8 = 1;
              ptVar10->flags = ptVar10->flags | 8;
            }
          }
          else {
            ptVar10->flags = ptVar10->flags | 4;
          }
          ptVar10->flags = ptVar10->flags | 2;
          psVar1 = &game_state.timber_searches[local_c].unchecked_count;
          *psVar1 = *psVar1 + -1;
          PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
          update_timber_availability(game_state.timber_searches + local_c);
          param_2 = param_2 + -1;
LAB_00494b4f:
          if (local_8 != 0) {
LAB_00494b5a:
            for (ptVar10 = game_state.timber_searches[local_c].first;
                ptVar10 != (T_timber_candidate *)0x0; ptVar10 = ptVar10->next) {
              if ((ptVar10->flags & 8) != 0) {
                uVar4 = ptVar10->cell;
                bVar3 = ptVar10->flags;
                sVar5 = ptVar10->cost;
                if ((bVar3 & 2) == 0) {
                  psVar1 = &game_state.timber_searches[local_c].unchecked_count;
                  *psVar1 = *psVar1 + -1;
                  PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
                }
                ptVar10->flags = ptVar10->flags & 0xfe;
                pptVar2 = &ptVar10->next;
                if (ptVar10->previous == (T_timber_candidate *)0x0) {
                  game_state.timber_searches[local_c].first = *pptVar2;
                }
                else {
                  ptVar10->previous->next = *pptVar2;
                }
                if (*pptVar2 != (T_timber_candidate *)0x0) {
                  (*pptVar2)->previous = ptVar10->previous;
                }
                psVar1 = &game_state.timber_searches[local_c].candidate_count;
                *psVar1 = *psVar1 + -1;
                bVar7 = false;
                ptVar10 = game_state.timber_searches[local_c].first;
                ptVar11 = (T_timber_candidate *)0x0;
                goto joined_r0x00494bcf;
              }
            }
            goto LAB_00494cbe;
          }
        }
      }
LAB_00494cd5:
      if (param_2 == 0) {
        return local_c;
      }
      local_c = local_c + 1;
    } while (param_2 != 0);
  } while( true );
joined_r0x00494bcf:
  if (ptVar10 == (T_timber_candidate *)0x0) goto LAB_00494bf1;
  if (ptVar10->cell == uVar4) {
    bVar7 = true;
    goto LAB_00494bf1;
  }
  if (ptVar10->cost < sVar5) {
    ptVar11 = ptVar10;
  }
  ptVar10 = ptVar10->next;
  goto joined_r0x00494bcf;
LAB_00494bf1:
  if (bVar7) {
    iVar8 = (int)&ptVar10[-0xa8cc7].cost / 0xe;
  }
  else {
    iVar9 = 0;
    ptVar10 = game_state.timber_candidates;
    do {
      iVar8 = iVar9;
      if ((ptVar10->flags & 1) == 0) break;
      iVar9 = iVar9 + 1;
      ptVar10 = ptVar10 + 1;
      iVar8 = -1;
    } while (iVar9 < 0x1e00);
    if (iVar8 != -1) {
      ptVar10->flags = 1;
      ptVar10->cell = uVar4;
      ptVar10->cost = sVar5;
      if (iVar8 != -1) {
        ptVar10 = (T_timber_candidate *)(iVar8 * 0xe + 0x93b2e0);
        if (ptVar11 == (T_timber_candidate *)0x0) {
          game_state.timber_candidates[iVar8].previous = (T_timber_candidate *)0x0;
          game_state.timber_candidates[iVar8].next = game_state.timber_searches[local_c].first;
          game_state.timber_searches[local_c].first = ptVar10;
          ptVar6 = game_state.timber_candidates[iVar8].next;
        }
        else {
          ptVar6 = ptVar11->next;
          ptVar11->next = ptVar10;
          game_state.timber_candidates[iVar8].previous = ptVar11;
          game_state.timber_candidates[iVar8].next = ptVar6;
        }
        if (ptVar6 != (T_timber_candidate *)0x0) {
          ptVar6->previous = ptVar10;
        }
        psVar1 = &game_state.timber_searches[local_c].candidate_count;
        *psVar1 = *psVar1 + 1;
        psVar1 = &game_state.timber_searches[local_c].unchecked_count;
        *psVar1 = *psVar1 + 1;
        PART(game_state,644608,4) = PART(game_state,644608,4) + 1;
      }
    }
  }
  psVar1 = &game_state.timber_searches[local_c].unchecked_count;
  *psVar1 = *psVar1 + -1;
  PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
  local_8 = local_8 + -1;
  game_state.timber_candidates[iVar8].flags = bVar3;
  game_state.timber_candidates[iVar8].flags = bVar3 & 0xf7;
LAB_00494cbe:
  if (local_8 == 0) goto LAB_00494cd5;
  goto LAB_00494b5a;
}
