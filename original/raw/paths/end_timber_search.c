#include "../original.h"

// 00493770
/* Drop a wood search and its candidates */

void end_timber_search(char *param_1,ushort param_2)

{
  T_timber_candidate **pptVar1;
  short *psVar2;
  byte bVar3;
  T_timber_candidate *ptVar4;
  int iVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  ushort local_2;

  iVar7 = (int)*param_1;
  local_2 = param_2 & 0xfefe;
  iVar6 = -1;
  if (((game_state.timber_searches[iVar7].flags & 1) != 0) &&
     (game_state.timber_searches[iVar7].cell == local_2)) {
    iVar6 = iVar7;
  }
  iVar7 = iVar6;
  if (iVar6 == -1) {
    iVar8 = 0;
    iVar5 = 0x93a7a0;
    do {
      if (((*(byte *)(iVar5 + 3) & 1) != 0) && (iVar7 = iVar8, *(ushort *)(iVar5 + 4) == local_2))
      break;
      iVar8 = iVar8 + 1;
      iVar5 = iVar5 + 0x18;
      iVar7 = iVar6;
    } while (iVar8 < 0x78);
    if (iVar7 == -1) {
      return;
    }
  }
  *param_1 = -1;
  bVar3 = game_state.timber_searches[iVar7].flags;
  if ((bVar3 & 2) != 0) {
    game_state.timber_searches[iVar7].flags = bVar3 & 0xfd;
    if (0 < (int)PART(game_state,644604,4)) {
      PART(game_state,644604,4) = PART(game_state,644604,4) + -1;
    }
    PART(game_state,644612,4) = 1;
    PART(game_state,644616,4) = 3;
    PART(game_state,644620,4) = 2;
    PART(game_state,644624,4) = 1;
    if ((int)PART(game_state,644608,4) < 1000) {
      if ((int)PART(game_state,644608,4) < 500) {
        if (299 < (int)PART(game_state,644608,4)) {
          PART(game_state,644616,4) = 1;
          PART(game_state,644624,4) = 1;
        }
      }
      else {
        PART(game_state,644616,4) = 1;
        PART(game_state,644624,4) = 2;
      }
    }
    else {
      PART(game_state,644616,4) = 1;
      PART(game_state,644624,4) = 3;
    }
  }
  ptVar4 = game_state.timber_searches[iVar7].first;
  while (ptVar4 != (T_timber_candidate *)0x0) {
    if ((ptVar4->flags & 2) == 0) {
      psVar2 = &game_state.timber_searches[iVar7].unchecked_count;
      *psVar2 = *psVar2 + -1;
      PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
    }
    ptVar4->flags = ptVar4->flags & 0xfe;
    pptVar1 = &ptVar4->next;
    if (ptVar4->previous == (T_timber_candidate *)0x0) {
      game_state.timber_searches[iVar7].first = *pptVar1;
    }
    else {
      ptVar4->previous->next = *pptVar1;
    }
    if (*pptVar1 != (T_timber_candidate *)0x0) {
      (*pptVar1)->previous = ptVar4->previous;
    }
    psVar2 = &game_state.timber_searches[iVar7].candidate_count;
    *psVar2 = *psVar2 + -1;
    ptVar4 = *pptVar1;
  }
  bVar3 = game_state.timber_searches[iVar7].flags;
  game_state.timber_searches[iVar7].flags = bVar3 & 0xfe;
  game_state.timber_searches[iVar7].flags = bVar3 & 0xf6;
  PART(game_state,644600,4) = PART(game_state,644600,4) + -1;
  return;
}
