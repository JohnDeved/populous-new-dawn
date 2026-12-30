/* The few helpers a compiler expects to exist. */
#include <stddef.h>
#include <stdint.h>

void *memset(void *at, int value, size_t count)
{
  uint8_t *p = at;
  while (count--) *p++ = value;
  return at;
}

void *memcpy(void *to, const void *from, size_t count)
{
  uint8_t *a = to;
  const uint8_t *b = from;
  while (count--) *a++ = *b++;
  return to;
}

/* For the checksum of a recording, see app/developer/recording.ts: every word times an odd number of its own. */
uint32_t sum_words(const uint32_t *words, uint32_t count)
{
  uint32_t sum = 0;
  for (uint32_t i = 0; i < count; i++) sum += words[i] * (i * 0x9e3779b1u | 1);
  return sum;
}

#ifdef __i386__
uint64_t __udivdi3(uint64_t a, uint64_t b)
{
  uint64_t quotient = 0, rest = 0;
  for (int bit = 63; bit >= 0; bit--) {
    rest = rest << 1 | (a >> bit & 1);
    if (rest >= b) {
      rest -= b;
      quotient |= 1ull << bit;
    }
  }
  return quotient;
}

int64_t __divdi3(int64_t a, int64_t b)
{
  uint64_t q = __udivdi3(a < 0 ? -(uint64_t)a : a, b < 0 ? -(uint64_t)b : b);
  return (a < 0) != (b < 0) ? -q : q;
}
#endif
