#include "../original.h"

// 004f25a0
/* A tribe's Shaman, or null when it has none */

T_object * tribe_get_shaman(T_tribe *tribe)

{
  return (T_object *)tribe->shaman;
}
