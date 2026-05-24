from __future__ import annotations

import uuid
from typing import Annotated

from arq.connections import ArqRedis
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from jwt import InvalidTokenError

from meshhawk.core.exceptions import TokenError
from meshhawk.core.security import TokenType, decode_token
from meshhawk.db import SessionDep
from meshhawk.models import User
from meshhawk.queue import get_redis_pool
from meshhawk.repos import AnalysisRepo, CaptureRepo, MacVendorRepo, UserRepo
from meshhawk.services import (
    AnalysisPipeline,
    FileStorage,
    GraphAnalyzer,
    LiveCaptureService,
    MacVendorService,
    PcapParser,
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=True)


def get_user_repo(session: SessionDep) -> UserRepo:
    return UserRepo(session=session)


def get_capture_repo(session: SessionDep) -> CaptureRepo:
    return CaptureRepo(session=session)


def get_analysis_repo(session: SessionDep) -> AnalysisRepo:
    return AnalysisRepo(session=session)


def get_mac_vendor_repo(session: SessionDep) -> MacVendorRepo:
    return MacVendorRepo(session=session)


UserRepoDep = Annotated[UserRepo, Depends(get_user_repo)]
CaptureRepoDep = Annotated[CaptureRepo, Depends(get_capture_repo)]
AnalysisRepoDep = Annotated[AnalysisRepo, Depends(get_analysis_repo)]
MacVendorRepoDep = Annotated[MacVendorRepo, Depends(get_mac_vendor_repo)]


def get_file_storage() -> FileStorage:
    return FileStorage()


def get_pcap_parser() -> PcapParser:
    return PcapParser()


def get_graph_analyzer() -> GraphAnalyzer:
    return GraphAnalyzer()


def get_mac_vendor_service(repo: MacVendorRepoDep) -> MacVendorService:
    return MacVendorService(repo=repo)


def get_live_capture_service(
    storage: Annotated[FileStorage, Depends(get_file_storage)],
) -> LiveCaptureService:
    return LiveCaptureService(storage=storage)


def get_analysis_pipeline(
    capture_repo: CaptureRepoDep,
    analysis_repo: AnalysisRepoDep,
    mac_vendor: Annotated[MacVendorService, Depends(get_mac_vendor_service)],
    parser: Annotated[PcapParser, Depends(get_pcap_parser)],
    analyzer: Annotated[GraphAnalyzer, Depends(get_graph_analyzer)],
) -> AnalysisPipeline:
    return AnalysisPipeline(
        capture_repo=capture_repo,
        analysis_repo=analysis_repo,
        mac_vendor=mac_vendor,
        parser=parser,
        analyzer=analyzer,
    )


FileStorageDep = Annotated[FileStorage, Depends(get_file_storage)]
LiveCaptureDep = Annotated[LiveCaptureService, Depends(get_live_capture_service)]
AnalysisPipelineDep = Annotated[AnalysisPipeline, Depends(get_analysis_pipeline)]


async def _redis_pool_dep() -> ArqRedis:
    return await get_redis_pool()


RedisQueueDep = Annotated[ArqRedis, Depends(_redis_pool_dep)]


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    users: UserRepoDep,
) -> User:
    try:
        payload = decode_token(token, expected_type=TokenType.ACCESS)
        user_id = uuid.UUID(payload.sub)
    except (InvalidTokenError, ValueError) as exc:
        raise TokenError(str(exc)) from exc

    user = await users.get(user_id)
    if user is None or not user.is_active:
        raise TokenError("User is inactive or no longer exists.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
