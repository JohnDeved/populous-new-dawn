#include "../original.h"

// 00493910
/* Get the best reachable wood of a search, or a code why there is none */

undefined1 __cdecl
query_timber_search(int search,T_object **wood,T_person *person,byte wait_until_done,byte skip_entrance)

{
  short *psVar1;
  T_timber_candidate **pptVar2;
  T_timber_candidate *ptVar3;
  bool bVar4;
  int iVar5;
  T_object *poVar6;
  byte bVar7;
  undefined1 local_1;

  local_1 = 2;
  if ((search != -1) && ((game_state.timber_searches[search].flags & 1) != 0)) {
    game_state.timber_searches[search].idle_turns = 0;
    game_state.timber_searches[search].person = person->id;
    if ((wait_until_done == 0) || ((game_state.timber_searches[search].flags & 2) == 0)) {
      local_1 = 3;
      for (ptVar3 = game_state.timber_searches[search].first; ptVar3 != (T_timber_candidate *)0x0;
          ptVar3 = ptVar3->next) {
        iVar5 = block_has_timber(ptVar3->cell,game_state.timber_searches[search].tribe);
        if (iVar5 == 0) {
          if ((ptVar3->flags & 2) == 0) {
            psVar1 = &game_state.timber_searches[search].unchecked_count;
            *psVar1 = *psVar1 + -1;
            PART(game_state,644608,4) = PART(game_state,644608,4) + -1;
          }
          ptVar3->flags = ptVar3->flags & 0xfe;
          pptVar2 = &ptVar3->next;
          if (ptVar3->previous == (T_timber_candidate *)0x0) {
            game_state.timber_searches[search].first = *pptVar2;
          }
          else {
            ptVar3->previous->next = *pptVar2;
          }
          if (*pptVar2 != (T_timber_candidate *)0x0) {
            (*pptVar2)->previous = ptVar3->previous;
          }
          psVar1 = &game_state.timber_searches[search].candidate_count;
          *psVar1 = *psVar1 + -1;
        }
      }
      bVar7 = 0;
      update_timber_availability(game_state.timber_searches + search);
      *(undefined2 *)&game_state.timber_searches[search].field_0xc = 0;
      if (game_state.timber_searches[search].candidate_count != 0) {
        bVar4 = false;
        do {
          if (bVar4) {
            return local_1;
          }
          for (ptVar3 = game_state.timber_searches[search].first; ptVar3 != (T_timber_candidate *)0x0;
              ptVar3 = ptVar3->next) {
            if ((ptVar3->flags & 4) == 0) {
              poVar6 = (T_object *)
                       choose_timber_in_block
                                 (game_state.timber_searches + search,ptVar3,skip_entrance,
                                  bVar7 == 0);
              *wood = poVar6;
              if (poVar6 != (T_object *)0x0) {
                local_1 = 0;
                bVar4 = true;
                break;
              }
            }
          }
          bVar7 = bVar7 + 1;
        } while (bVar7 < 2);
      }
    }
    else {
      local_1 = 1;
    }
  }
  return local_1;
}
