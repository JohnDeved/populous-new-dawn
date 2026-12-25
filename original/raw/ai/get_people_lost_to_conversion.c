#include "../original.h"

// 004f21e0
/* Number of people of a tribe that enemy Preachers have converted */

ushort get_people_lost_to_conversion(T_tribe *tribe)

{
  return tribe->people_lost_to_conversion;
}
