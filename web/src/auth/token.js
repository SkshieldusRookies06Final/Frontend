// 로그인해 받은 토큰. 세션 저장소라 탭을 닫으면 사라진다.
// 로그아웃은 이 토큰을 버리는 것이다. 서버에 토큰을 되돌리는 길은 없다(G-02 결정 10).
const KEY = 'access_token'

export const getToken = () => sessionStorage.getItem(KEY)
export const setToken = (token) => sessionStorage.setItem(KEY, token)
export const clearToken = () => sessionStorage.removeItem(KEY)
