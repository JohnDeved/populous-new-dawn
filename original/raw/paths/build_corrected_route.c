#include "../original.h"

// 004ea920
/* Correct copies of both end points, then build a route between them */

uint32_t build_corrected_route(T_person *person,uint *from,uint *to,uint param_4)

{
  uint local_8;
  uint local_4;

  local_4 = *from;
  local_8 = *to;
  correct_route_endpoints(person,&local_4,(byte *)&local_8);
  build_person_route(person,(ushort *)&local_4,(byte *)&local_8,param_4);
  return;
}
