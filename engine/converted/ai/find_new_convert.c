#include "../original.h"

// 004f5f40
/* First person of the tribe still marked as newly converted */

T_person * find_new_convert(T_tribe *tribe)

{
  T_person *ppVar1;

  ppVar1 = tribe->people;
  while( true ) {
    if (ppVar1 == (T_person *)0x0) {
      return (T_person *)0x0;
    }
    if ((ppVar1->flags4 & 0x40000) != 0) break;
    ppVar1 = (T_person *)ppVar1->next_in_list;
  }
  return ppVar1;
}
