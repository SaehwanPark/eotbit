export type Seconds = number & { readonly __brand: 'Seconds' };
export type EntityId = number & { readonly __brand: 'EntityId' };

// 외부의 수치는 이 경계에서만 검증 후 단위를 부여한다.
export function seconds(value: number): Seconds {
  if (!Number.isFinite(value) || value < 0) throw new RangeError('시간은 0 이상이어야 합니다.');
  return value as Seconds;
}

export function entityId(value: number): EntityId {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError('잘못된 개체 ID입니다.');
  return value as EntityId;
}

export function assertNever(value: never): never {
  throw new Error(`처리되지 않은 상태 ${JSON.stringify(value)}`);
}
