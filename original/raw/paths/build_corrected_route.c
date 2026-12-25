#include "../original.h"

// 004ea920
/* Correct copies of both end points, then build a route between them */

ushort build_corrected_route(T_person *person,uint *from,uint *to,uint param_4)

{
  struct __attribute__((packed)) { uint local_8; uint local_4; } frame_8;

  frame_8.local_4 = *from;
  frame_8.local_8 = *to;
  correct_route_endpoints(person,&frame_8.local_4,(byte *)&frame_8.local_8);
  build_person_route(person,(ushort *)&frame_8.local_4,(byte *)&frame_8.local_8,param_4);
  return;
}
