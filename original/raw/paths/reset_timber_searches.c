#include "../original.h"

// 00493a40
/* Drop all wood searches */

void reset_timber_searches(void)

{
  int iVar1;
  T_timber_search *ptVar2;
  T_timber_search *ptVar3;
  undefined4 *puVar4;
  T_timber_search *ptVar5;

  puVar4 = (undefined4 *)&game_state.field_0x9d5f8;
  for (iVar1 = 0x6bdc; iVar1 != 0; iVar1 = iVar1 + -1) {
    *puVar4 = 0;
    puVar4 = puVar4 + 1;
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
  ptVar2 = game_state.timber_searches;
  do {
    ptVar3 = ptVar2 + 1;
    ptVar5 = ptVar2;
    for (iVar1 = 6; iVar1 != 0; iVar1 = iVar1 + -1) {
      ptVar5->step = 0;
      ptVar5->steps = 0;
      ptVar5->tribe = 0;
      ptVar5->flags = 0;
      ptVar5 = (T_timber_search *)&ptVar5->cell;
    }
    ptVar2->steps = 5;
    ptVar2 = ptVar3;
  } while (ptVar3 < game_state.timber_candidates);
  return;
}
